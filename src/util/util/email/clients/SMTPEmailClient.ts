import { BaseEmailClient, IEmail } from "./IEmailClient";
import { Config } from "@spacebar/util";

export class SMTPEmailClient extends BaseEmailClient {
    nodemailer?: unknown;
    transporter: unknown;
    get isReady(): boolean { return !!this.transporter; }
    // nodemailer?: typeof import("nodemailer"); // for dev
    // transporter: import("nodemailer").Transporter; // for dev
    override async init(): Promise<void> {
        try {
            // try to import the transporter package
            this.nodemailer = require("nodemailer");
        } catch {
            // if the package is not installed, log an error and return void so we don't set the transporter
            console.error("[Email] nodemailer is not installed. Please run `bun add --no-save nodemailer` to install it.");
            return;
        }
        // get configuration
        const { host, port, secure, starttls, allowInsecure, username, password } = Config.get().email.smtp;

        // ensure all required configuration values are set
        if (!host || !port || secure === null) return console.error("[Email] SMTP has not been configured correctly.");

        if (!Config.get().email.senderAddress && !Config.get().general.correspondenceEmail)
            return console.error(
                '[Email] You have to configure either "email_senderAddress" or "general_correspondenceEmail" for emails to work. The configured value is used as the sender address.',
            );

        // Common setup error: port 587 requires STARTTLS, while port 465 expects
        // implicit TLS. Report the effective settings without exposing credentials.
        const useImplicitTLS = port === 465 ? true : port === 587 ? false : secure;
        const requireSTARTTLS = port === 587 ? true : port === 465 ? false : starttls;
        if (useImplicitTLS !== secure || requireSTARTTLS !== starttls)
            console.warn(`[Email] SMTP port ${port} needs secure=${useImplicitTLS} and starttls=${requireSTARTTLS}; overriding mismatched TLS flags`);
        console.info(`[Email] SMTP connecting to ${host}:${port} (implicit TLS=${useImplicitTLS}, STARTTLS required=${requireSTARTTLS})`);
        if (!!username !== !!password) console.warn("[Email] SMTP username and password must both be configured for authenticated sending");

        /* Allow for SMTP relays with and without username/passwords (IE: Smarthosts/Local Relays, etc) */
        const nodemailer_opts = {
            host: host,
            port: port,
            secure: useImplicitTLS,
            ...(requireSTARTTLS ? { requireTLS: true } : !useImplicitTLS ? { ignoreTLS: true } : {}),
            ...(allowInsecure
                ? {
                      tls: {
                          rejectUnauthorized: false,
                      },
                  }
                : {}),
            ...(username && password
                ? {
                      auth: {
                          user: username,
                          pass: password,
                      },
                  }
                : {}),
        };

        // construct the transporter
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-expect-error
        const transporter = this.nodemailer.createTransport(nodemailer_opts);

        // verify connection configuration
        const verified = await transporter.verify().catch((err: unknown) => {
            const error = err as { code?: string; message?: string };
            console.error(`[Email] SMTP verification failed (${error.code ?? "unknown"}): ${error.message ?? "connection error"}`);
            console.error("[Email] Check outgoing port access, SMTP credentials, and TLS mode. Port 587 uses STARTTLS; port 465 uses implicit TLS.");
            return false;
        });

        // if verification failed, return void and don't set transporter
        if (!verified) return;

        this.transporter = transporter;
        console.info("[Email] SMTP connection verified successfully");
    }

    override async sendMail(email: IEmail): Promise<void> {
        if (!this.nodemailer) throw new Error("nodemailer not initialized");
        if (!this.transporter) throw new Error("nodemailer transporter not initialized");

        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-expect-error
        await this.transporter.sendMail({
            to: email.to,
            from: email.from,
            subject: email.subject,
            text: email.text,
            html: email.html,
        });
    }
}
