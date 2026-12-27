export class BadgePreferencesSchema {
    /** every badge in the order it should show up; `hidden: true` keeps it off the profile */
    badges: { id: string; hidden?: boolean }[];
}
