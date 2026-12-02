# Quickstart

Source: https://inditextech.github.io/weavejs/5.11.0/main/quickstart/

**Weave.js** is a framework for building collaborative visual tools. It’s composable, extendable, and includes a CLI for quickly scaffolding projects.

In this quickstart, you will learn how to set up your first real-time collaborative canvas project with Weave.js.

![The sample app running in a browser where a user enters a room with a username then draws a rectangle and a second user joins and moves it](https://inditextech.github.io/weavejs/5.11.0/main/_images/quickstart-app-poster-light.png)

## Prerequisites

Before you begin, ensure you meet the [requirements](requirements.md).

## What you will set up

- An [Express backend server](application-structure.md#backend-artifact) that handles real-time synchronization using a Weave.js Store provider.
- A [Next.js frontend application](application-structure.md#frontend-artifact) that uses Weave.js to render a collaborative canvas with live updates.

## Step by step

### 1. Scaffold the backend project

First, create the backend server that will handle all the real-time synchronization using a Weave.js Store provider. In this case, use the [Weave.js Store WebSockets](build/stores/websockets-store.md).

Open a terminal in your preferred folder and execute the following command:

- pnpm
- npm
- yarn

```bash
pnpm create weave-backend-app
```

```bash
npm create weave-backend-app
```

```bash
yarn create weave-backend-app
```

The CLI will prompt you with the following:

1. **Project name:** The folder name for the backend project (e.g. `my-service`).
2. **Select the store:** For this quickstart, select the store named: **Express.js: Weave.js Websockets Store**
3. **Install dependencies automatically:** Select **YES**. This will install the necessary dependencies of the project.

Once complete, start the server:

- pnpm
- npm
- yarn

```bash
cd [backend-project-name]
pnpm run dev
```

```bash
cd [backend-project-name]
npm run dev
```

```bash
cd [backend-project-name]
yarn run dev
```

This will start the backend server at `http://localhost:8080`.

To verify everything is running correctly, open a browser and enter the URL `http://localhost:8080/api/v1/health`.

You should see the following response:

```json
{ "status": "OK" }
```

### 2. Scaffold the frontend project

Now, create the frontend application on top of Next.js and powered by Weave.js. This project will render the UI and canvas with live updates.

Open a new terminal in the same parent folder as the backend project and execute the following command:

- pnpm
- npm
- yarn

```bash
pnpm create weave-frontend-app
```

```bash
npm create weave-frontend-app
```

```bash
yarn create weave-frontend-app
```

The CLI will prompt you with the following:

1. **Project name:** The folder name for the frontend project (e.g. `my-app`).
2. **Select the store:** For this quickstart, select the store named: **Express.js: Weave.js Websockets Store**
3. **Install dependencies automatically:** Select **YES**.

Once complete, start the frontend application:

- pnpm
- npm
- yarn

```bash
cd [frontend-project-name]
pnpm run dev
```

```bash
cd [frontend-project-name]
npm run dev
```

```bash
cd [frontend-project-name]
yarn run dev
```

This will start the Next.js frontend application at `http://localhost:3030`.

> **Note**
> Self-signed certificate warning
>
> When running `npm run dev`, you might see a warning about self-signed certificates. This is expected. Next.js is setting up HTTPS for local development, and may prompt for your system password. It is a one-time setup.

Open a browser and navigate to `http://localhost:3030`. You should see the room entry page (Next.js may take a moment to compile):

![Enter room page of the Weave.js project](https://inditextech.github.io/weavejs/5.11.0/main/_images/enter-room.png)

Join a room and interact with the canvas

To start using the canvas, follow these steps:

1. Enter the room name you want to join.
2. Type your username.
3. Press the **ENTER** button.

Once the room is loaded (note that pages may take some time to compile), you should see the following screen:

![Room page of the Weave.js project](https://inditextech.github.io/weavejs/5.11.0/main/_images/room.png)

Add shapes, draw elements, or interact with objects on the canvas. Changes are synchronized in real time across all participants in the room.

## Next steps

Now that you have completed the quickstart, you are ready to dive deeper into Weave.js and unlock its full potential. Here are some recommended next steps:

### Explore the building blocks

To learn how to build modular and interactive tools, explore how Weave.js is structured under the hood, and get familiar with core concepts like:

- [Nodes](build/nodes/index.md)
- [Plugins](build/plugins/index.md)
- [Actions](build/actions/index.md)

### Review the API Reference

Dive into [API reference](../sdk/index.md) to explore all available methods, utilities, and configuration options. This is your go-to resource as you start building more advanced features.
