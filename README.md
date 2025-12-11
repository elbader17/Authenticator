# Runik Authenticator

A complete authentication system using Go (Fiber) backend and Firebase Auth (Frontend + Admin SDK).

## Features
- **Secure Authentication**: Google Login & Email/Password Registration.
- **Enhanced UI**: Professional design with separate Login/Register views and password validation.
- **Data Sync**: Automatically syncs user data (Name, Email, Picture) to Firestore.
- **Token Management**: Verify, refresh, and manage Firebase ID Tokens.
- **Backend Integration**: Go middleware to protect API routes.

## Authentication Cycle (How it Works)
1.  **Frontend Login**: The user logs in via the Frontend (Google or Email/Password) using the Firebase Client SDK.
2.  **Token Acquisition**: Firebase returns a JWT **ID Token** to the frontend.
3.  **Backend Sync**: The frontend sends this ID Token to the Backend (`POST /api/login`) in the `Authorization` header.
4.  **Verification**: The Backend (Go) verifies the token using the Firebase Admin SDK.
5.  **Data Persistence**: If valid, the Backend extracts user claims (UID, Email, Name, Picture) and updates the **Firestore** database.
6.  **Session**: Subsequent requests to protected endpoints (like `/api/me`) require the ID Token header to authenticate.

## Database Schema (Firestore)

### Collection: `users`
Document ID: `uid` (The unique Firebase User ID)

| Field | Type | Description |
| :--- | :--- | :--- |
| `uid` | String | Unique User ID (Primary Key). |
| `email` | String | User's email address. |
| `name` | String | User's display name. |
| `picture` | String | URL to the user's profile picture. |
| `roleId` | String | ID of the role document (e.g., "admin"). |
| `settingsId` | String | ID of the linked settings document. |

### Collection: `roles`
Document ID: Role Name (e.g., `admin`, `user`)

| Field | Type | Description |
| :--- | :--- | :--- |
| `name` | String | Display name of the role (e.g., "Admin"). |

### Collection: `settings`
Document ID: Auto-generated

| Field | Type | Description |
| :--- | :--- | :--- |
| `test` | String | Default setting (value: "test"). |
| `...` | Any | Other user-specific settings. |

---

## API Documentation

### 1. Login / Sync User
Verifies the Firebase ID Token and synchronizes user data to Firestore.

- **Endpoint**: `POST /api/login`
- **Headers**:
    - `Authorization`: `Bearer <FIREBASE_ID_TOKEN>`
- **Response (200 OK)**:
    ```json
    {
      "message": "User logged in and synced",
      "uid": "user_xyz123",
      "email": "user@example.com"
    }
    ```

### 2. Register (Alias)
Functionally identical to Login. Used for semantic clarity during registration.

- **Endpoint**: `POST /api/register`
- **Headers**:
    - `Authorization`: `Bearer <FIREBASE_ID_TOKEN>`
- **Response (200 OK)**: Same as Login.

### 3. Get Current User Profile
Retrieves the user's data stored in Firestore, including **resolved** Role and Settings data.

- **Endpoint**: `GET /api/me`
- **Headers**:
    - `Authorization`: `Bearer <FIREBASE_ID_TOKEN>`
- **Response (200 OK)**:
    ```json
    {
      "uid": "user_xyz123",
      "email": "user@example.com",
      "name": "John Doe",
      "picture": "https://...",
      "roleId": "admin",
      "settingsId": "settings_abc123",
      "role": {
        "id": "admin",
        "name": "Admin"
      },
      "settings": {
        "id": "settings_abc123",
        "test": "test"
      }
    }
    ```

### 4. Get Available Roles
Lists all roles available in the system.

- **Endpoint**: `GET /api/roles`
- **Headers**:
    - `Authorization`: `Bearer <FIREBASE_ID_TOKEN>`
- **Response (200 OK)**:
    ```json
    [
      {
        "id": "admin",
        "name": "Admin"
      },
      {
        "id": "user",
        "name": "User"
      }
    ]
    ```

### 5. Get Configuration
Returns the public Firebase configuration needed to initialize the frontend SDK.

- **Endpoint**: `GET /api/config`
- **Response (200 OK)**:
    ```json
    {
      "apiKey": "...",
      "authDomain": "...",
      "projectId": "..."
      // ... other config fields
    }
    ```

---

## Firebase Setup Guide

### 1. Create Project
1.  Go to the [Firebase Console](https://console.firebase.google.com/).
2.  Click **"Add project"** and follow the setup wizard.

### 2. Enable Authentication
1.  Go to **Build** -> **Authentication**.
2.  Click **"Get Started"**.
3.  **Sign-in method** tab:
    - Enable **Email/Password**.
    - Enable **Google**.
4.  **Settings** tab -> **Authorized domains**:
    - Add `localhost` and `127.0.0.1` to the list to allow local testing.

### 3. Enable Firestore Database
1.  Go to **Build** -> **Firestore Database**.
2.  Click **"Create database"**.
3.  Choose a location (e.g., `nam5 (us-central)`).
4.  Start in **Test mode** (for development) or **Production mode** (requires setting up security rules).

### 4. Get Backend Credentials (Service Account)
1.  Go to **Project settings** (gear icon) -> **Service accounts**.
2.  Click **"Generate new private key"**.
3.  Save the JSON file as `serviceAccountKey.json` in the root folder of this project.

### 5. Get Frontend Configuration (.env)
1.  Go to **Project settings** -> **General**.
2.  Scroll down to **Your apps**.
3.  Click the **Web** icon (`</>`) to register a new web app.
4.  Copy the `firebaseConfig` values and create a `.env` file in the root folder:

```env
FIREBASE_API_KEY=your_api_key
FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
FIREBASE_PROJECT_ID=your_project_id
FIREBASE_STORAGE_BUCKET=your_project_id.firebasestorage.app
FIREBASE_MESSAGING_SENDER_ID=your_sender_id
FIREBASE_APP_ID=your_app_id
FIREBASE_MEASUREMENT_ID=your_measurement_id
```

## Running the Project

### Prerequisites
- [Go 1.24+](https://go.dev/dl/) installed.

### Start Server
```bash
# Install dependencies
go mod tidy

# Run the application
go run main.go
```

Open [http://localhost:8080](http://localhost:8080) in your browser.
