export class ChannelLimits {
    allowSlowmodeBypass: boolean = true;
    maxPins: number = 500;
    maxTopic: number = 1024;
    maxWebhooks: number = 100;
    maxName: number = 100;
    maxGroupDmRecipients: number = 10; // everyone in a group DM, its owner included
}
