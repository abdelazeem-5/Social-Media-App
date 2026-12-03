import nodemailer from "nodemailer";
import { env } from "../config/env";

const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 587,
    secure: false,
    auth: {
        user: env.nodemailer.user,
        pass: env.nodemailer.password,
    },
});

const sendEmail = async (
    to: string,
    subject: string,
    html: string
): Promise<void> => {
    await transporter.sendMail({
        from: `"Social Media App" <${env.nodemailer.user}>`,
        to,
        subject,
        html,
    });
};

export { sendEmail };
