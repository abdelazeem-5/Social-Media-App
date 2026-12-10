import { MailjetProvider } from "../../pkg/notification/mailjet";
import { NodemailerProvider } from "../../pkg/notification/nodemailer";
import { FirebaseProvider } from "../../pkg/notification/firebase";
import { env } from "../config/env";
import fs from "node:fs";

export const mailjetProvider = new MailjetProvider(env.mailjet);

export const nodemailerProvider = new NodemailerProvider(env.nodemailer);

const firebaseConfig = JSON.parse(
    fs.readFileSync("src/lib/config/social-media-app-52f97-firebase-adminsdk-fbsvc-63420414f1.json", "utf-8")
);
export const firebaseProvider = new FirebaseProvider(firebaseConfig);