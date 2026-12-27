(() => {
  "use strict";
  const chevron = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 7 5 5 5-5"/></svg>';
  const check = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 10 4 4 8-8"/></svg>';
  document.querySelectorAll('[data-language-picker]').forEach((host, index) => {
    const select = host.querySelector('select');
    if (!select || host.dataset.languageDropdownReady === 'true') return;
    host.dataset.languageDropdownReady = 'true';
    select.classList.add('language-select-native');
    const dropdown = document.createElement('div');
    dropdown.className = 'language-dropdown';
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'language-dropdown-trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-label', 'Choose website language');
    trigger.innerHTML = `<span></span>${chevron}`;
    const menu = document.createElement('div');
    menu.className = 'language-dropdown-menu';
    menu.id = `language-dropdown-options-${index + 1}`;
    menu.setAttribute('role', 'listbox');
    menu.setAttribute('aria-label', 'Website language');
    trigger.setAttribute('aria-controls', menu.id);
    const options = [...select.options].map((option) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'language-dropdown-option';
      button.setAttribute('role', 'option');
      button.dataset.value = option.value;
      button.innerHTML = `<span>${option.textContent}</span><span class="language-option-check"></span>`;
      button.addEventListener('click', () => {
        if (select.value !== option.value) {
          select.value = option.value;
          select.dispatchEvent(new Event('change', { bubbles: true }));
        }
        close();
        trigger.focus();
      });
      menu.append(button);
      return button;
    });
    dropdown.append(trigger, menu);
    host.append(dropdown);
    const sync = () => {
      const option = select.options[select.selectedIndex] || select.options[0];
      trigger.querySelector('span').textContent = option ? option.textContent : 'Language';
      options.forEach((button) => {
        const selected = button.dataset.value === select.value;
        button.setAttribute('aria-selected', String(selected));
        button.querySelector('.language-option-check').innerHTML = selected ? check : '';
      });
    };
    const open = () => {
      dropdown.classList.add('open');
      menu.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      const selected = options.find((button) => button.dataset.value === select.value);
      (selected || options[0])?.focus({ preventScroll: true });
    };
    function close() {
      dropdown.classList.remove('open');
      menu.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
    }
    trigger.addEventListener('click', () => menu.hidden ? open() : close());
    trigger.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(); }
    });
    menu.addEventListener('keydown', (event) => {
      const current = options.indexOf(document.activeElement);
      if (event.key === 'Escape') { event.preventDefault(); close(); trigger.focus(); }
      else if (event.key === 'ArrowDown') { event.preventDefault(); options[(current + 1) % options.length]?.focus(); }
      else if (event.key === 'ArrowUp') { event.preventDefault(); options[(current - 1 + options.length) % options.length]?.focus(); }
      else if (event.key === 'Home') { event.preventDefault(); options[0]?.focus(); }
      else if (event.key === 'End') { event.preventDefault(); options.at(-1)?.focus(); }
    });
    document.addEventListener('pointerdown', (event) => { if (!dropdown.contains(event.target)) close(); });
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape') close(); });
    select.addEventListener('change', sync);
    sync();
    menu.hidden = true;
  });
})();
