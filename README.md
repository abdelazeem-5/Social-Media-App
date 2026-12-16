# 🌐 Social Media App

A feature-based social networking backend built with Node.js, TypeScript, and modern backend technologies.

![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)
![Mongoose](https://img.shields.io/badge/Mongoose-880000?style=for-the-badge&logo=mongoose&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-DC382D?style=for-the-badge&logo=redis&logoColor=white)
![GraphQL](https://img.shields.io/badge/GraphQL-E10098?style=for-the-badge&logo=graphql&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-010101?style=for-the-badge&logo=socketdotio&logoColor=white)
![JWT](https://img.shields.io/badge/JWT-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white)
![Zod](https://img.shields.io/badge/Zod-3E67B1?style=for-the-badge&logo=zod&logoColor=white)
![Multer](https://img.shields.io/badge/Multer-4A4A4A?style=for-the-badge&logo=nodedotjs&logoColor=white)
![TSyringe](https://img.shields.io/badge/TSyringe-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![AWS S3](https://img.shields.io/badge/AWS_S3-569A31?style=for-the-badge&logo=amazons3&logoColor=white)
![AWS Lambda](https://img.shields.io/badge/AWS_Lambda-FF9900?style=for-the-badge&logo=awslambda&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)
![Nodemailer](https://img.shields.io/badge/Nodemailer-22A7F0?style=for-the-badge&logo=minutemailer&logoColor=white)
![Mailjet](https://img.shields.io/badge/Mailjet-FF6B35?style=for-the-badge&logo=maildotru&logoColor=white)
![Google Auth](https://img.shields.io/badge/Google_Auth-4285F4?style=for-the-badge&logo=google&logoColor=white)

---

## 📖 About

Social Media App is a backend application for a social networking platform, providing authentication, user management, posts, comments, messaging, and real-time communication.

Built with **Node.js, TypeScript, and Express.js**, the application follows a **Modular Monolithic Architecture with Feature-Based Layered Design**, emphasizing separation of concerns, dependency injection, and reusable infrastructure.

## 🏗️ Architecture

The application consists of five feature modules:

| Module  | Responsibility                           |
| ------- | ---------------------------------------- |
| Auth    | Authentication and account access        |
| User    | User management and social relationships |
| Post    | Post management                          |
| Comment | Comment management                       |
| Message | Messaging and real-time communication    |

Each module organizes its functionality into layers such as Routes, Controllers, Services, Repositories, and Models.

Shared infrastructure is maintained separately in `src/lib/`.

## 🛠️ Tech Stack

| Category             | Technologies             |
| -------------------- | ------------------------ |
| Runtime & Language   | Node.js, TypeScript      |
| Framework            | Express.js               |
| Database             | MongoDB, Mongoose        |
| Caching              | Redis, ioredis           |
| APIs                 | REST, GraphQL            |
| Real-Time            | Socket.IO                |
| Authentication       | JWT, bcrypt, Google Auth |
| Validation           | Zod                      |
| Dependency Injection | TSyringe                 |
| Cloud Services       | AWS S3, AWS Lambda       |
| Notifications        | Firebase Cloud Messaging |
| Email                | Nodemailer, Mailjet      |
| File Upload          | Multer                   |

## ✨ Features

- User registration, login, and authentication.
- JWT-based authentication and session management.
- Google authentication and OTP-related flows.
- User profiles and social relationships.
- Posts and comments management.
- Messaging and real-time communication with Socket.IO.
- REST API and GraphQL integration.
- Redis caching and idempotency utilities.
- Cloud storage integration with AWS S3.
- Firebase notifications.
- Email integration using Nodemailer and Mailjet.
- Centralized error handling and request validation.
- Dependency injection using TSyringe.

## 📁 Project Structure

```text
Social-Media-App/
├── public/
│   ├── index.html
│   ├── chat.html
│   ├── css/
│   └── js/
│
└── src/
    ├── app.ts
    ├── route.ts
    ├── server.ts
    ├── app/
    │   ├── auth/
    │   ├── user/
    │   ├── post/
    │   ├── comment/
    │   └── message/
    ├── graphql/
    │   ├── context.ts
    │   └── graphql.ts
    └── lib/
        ├── auth/
        ├── cache/
        ├── cloud/
        ├── config/
        ├── db/
        ├── di/
        ├── enum/
        ├── error/
        ├── idempotency/
        ├── interface/
        ├── media/
        ├── notification/
        ├── socket-io/
        └── validation/
```

## 🚀 Getting Started

### Prerequisites

- Node.js
- npm
- MongoDB
- Redis

### Installation

```bash
git clone https://github.com/your-username/social-media-app.git
cd social-media-app
npm install
```

Configure your environment variables in `.env`, then start the development server:

```bash
npm run dev
```

## 💡 Engineering Highlights

- Modular Monolithic Architecture.
- Feature-Based Layered Design.
- Dependency Injection with TSyringe.
- REST and GraphQL APIs.
- Real-Time Communication with Socket.IO.
- Redis-based caching infrastructure.
- Cloud and third-party service integrations.
- Type-safe development with TypeScript and Zod.

---

---

<p align="center">

**Built with Node.js & TypeScript & Express.js**

</p>
