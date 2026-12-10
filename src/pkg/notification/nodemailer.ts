import { INotificationProvider } from "./notification.interface";
import { createTransport, Transporter } from "nodemailer";

interface INodemailerConfig {
    host: string;
    port: number;
    user: string;
    password: string;
    fromEmail: string;
    fromName: string;
}

export class NodemailerProvider implements INotificationProvider {
    private client: Transporter;
    private readonly fromEmail: string;
    private readonly fromName: string;

    constructor(config: INodemailerConfig) {
        this.client = createTransport({
            host: config.host,
            port: config.port,
            secure: false,
            auth: {
                user: config.user,
                pass: config.password,
            },
        });

        this.fromEmail = config.fromEmail;
        this.fromName = config.fromName;
    }

    async send(to: string, title: string, body: string): Promise<void> {
        await this.client.sendMail({
            from: {
                name: this.fromName,
                address: this.fromEmail
            },
            to: to,
            subject: title,
            html: body
        });
    }
}