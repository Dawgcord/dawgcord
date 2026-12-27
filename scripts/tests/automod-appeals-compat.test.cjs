/* SPDX-License-Identifier: AGPL-3.0-only */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function fixture() {
  const users = new Map();
  const actions = [];
  const appeals = [];
  let nextId = 1;
  const User = {
    findOne: async ({ where }) => users.get(where.id) || null,
    update: async ({ id }, updates) => {
      const u = users.get(id);
      if (u) Object.assign(u, updates);
      return { affected: u ? 1 : 0 };
    },
  };
  const AutomodAction = {
    findOne: async ({ where }) => {
      if (where.id) return actions.find(a => a.id === where.id && (!where.user_id || a.user_id === where.user_id)) || null;
      const matches = actions.filter(a => a.user_id === where.user_id && a.reversed === false && where.action.values.includes(a.action));
      return matches.sort((a,b)=>b.created_at-a.created_at)[0] || null;
    },
  };
  const AutomodAppeal = {
    findOne: async ({ where }) => appeals.find(a => a.user_id === where.user_id && a.restriction_key === where.restriction_key) || null,
    create: row => ({ ...row, save: async function() { const saved = { ...row, id: String(nextId++), created_at: new Date(), status: 'pending' }; appeals.push(saved); return saved; } }),
    update: async (where, fields) => {
      const found = appeals.find(a => a.id === where.id && a.status === where.status && (!where.resolved_by || a.resolved_by === where.resolved_by));
      if (found) Object.assign(found, fields);
      return { affected: found ? 1 : 0 };
    },
  };
  const file = path.join(__dirname, '../../src/api/util/utility/automodAppeals.ts');
  const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), { fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} };
  const requireStub = id => {
    if (id === 'typeorm') return { In: values => ({ values }) };
    if (id === '@spacebar/database') return { AutomodAction, AutomodAppeal, User };
    if (id === '@spacebar/schemas') return { AccountStandingState: { SUSPENDED: 500 }, UserFlags: { FLAGS: { DISABLED: 1n << 41n } } };
    if (id === './instanceAutomod') return { reverseAutomodAction: async (action, staff, kind) => { action.reversed = true; action.reversal = kind; } };
    throw new Error('Unexpected dependency: ' + id);
  };
  vm.runInNewContext(js, { require: requireStub, module, exports: module.exports, Date, BigInt, Number, console, Error }, { filename: file });
  return { api: module.exports, users, actions, appeals };
}

test('appeals only apply to held, suspended or moderator-disabled accounts', () => {
  const { api } = fixture();
  assert.equal(api.appealRestrictionOf({id:'1',join_status:'pending'}),'held');
  assert.equal(api.appealRestrictionOf({id:'1',suspended_until:new Date(Date.now()+80000)}),'suspended');
  assert.equal(api.appealRestrictionOf({id:'1',disabled:true,flags:Number(1n<<41n)}),'disabled');
  assert.equal(api.appealRestrictionOf({id:'1',disabled:true,flags:0}),null);
  assert.equal(api.appealRestrictionOf({id:'1'}),null);
});

test('one appeal per restriction, and a decision cannot be claimed twice', async () => {
  const {api,users,appeals} = fixture();
  const subject={id:'42',username:'user',join_status:'pending'};
  users.set(subject.id,subject);
  const first=await api.submitAppeal(subject,'Please review');
  assert.equal(first.created,true);
  assert.equal((await api.submitAppeal(subject,'Another appeal')).created,false);
  assert.equal(appeals.length,1);
  assert.equal((await api.publicAppealState(await api.appealState(subject))).can_appeal,false);
  assert.equal(await api.resolveAutomodAppeal(appeals[0],true,'moderator'),true);
  assert.equal(subject.join_status,'approved');
  assert.equal(await api.resolveAutomodAppeal(appeals[0],false,'second'),false);
});

test('an appeal for an earlier suspension must not clear a newer automod suspension', async () => {
  const {api,users,actions,appeals}=fixture();
  const subject={id:'99',username:'test',suspended_until:new Date(Date.now()+60000)};
  users.set(subject.id,subject);
  const old={id:'a1',user_id:'99',action:'suspend',rule:'word',reversed:false,created_at:new Date(Date.now()-50000),suspended_until:subject.suspended_until};
  actions.push(old);
  await api.submitAppeal(subject,'Appeal old action');
  const newer={id:'a2',user_id:'99',action:'suspend',rule:'word',reversed:false,created_at:new Date(),suspended_until:new Date(Date.now()+180000)};
  actions.push(newer);subject.suspended_until=newer.suspended_until;
  assert.equal(await api.resolveAutomodAppeal(appeals[0],true,'mod'),true);
  assert.equal(subject.suspended_until,newer.suspended_until);
  assert.equal(newer.reversed,false);
});
