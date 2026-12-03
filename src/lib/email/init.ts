import { MailjetProvider } from "../../pkg/email/mailjet";
import { MailProvider } from "../../pkg/email/mail.interface";
import { env } from "../config/env";

const mailjetProvider: MailProvider = new MailjetProvider({
    apiKey: env.mailjet.apiKey,
    apiSecret: env.mailjet.apiSecret,
    fromEmail: env.mailjet.fromEmail,
    fromName: env.mailjet.fromName,
});

export { mailjetProvider };
