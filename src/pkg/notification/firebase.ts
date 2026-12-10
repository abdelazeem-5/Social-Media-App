import { INotificationProvider } from "./notification.interface";
import { App, cert, initializeApp } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import { ServiceAccount } from "firebase-admin";

export class FirebaseProvider implements INotificationProvider {
    private readonly client: App;

    constructor(config: ServiceAccount) {
        this.client = initializeApp({
            credential: cert(config)
        });
    }

    async send(to: string, title: string, body: string) {
        const message = {token: to, notification: {title, body}};

        await getMessaging(this.client).send(message);
    }
}