# Turn on accounts and email alerts

The app works fully without this. Turning it on adds Google sign-in, the same profile on every device, and a daily email of hackathons that suit each person. It takes about 15 minutes.

## 1. Accounts

1. At [console.firebase.google.com](https://console.firebase.google.com), create a project. The free Spark plan is enough.
2. **Authentication > Sign-in method:** enable **Google**.
3. **Authentication > Settings > Authorised domains:** add the domain your app is on, such as `yourname.github.io`.
4. **Firestore Database:** create a database in production mode. `asia-south1` (Mumbai) is closest for users in India. The location can't be changed later.
5. **Firestore Database > Rules:** paste everything from [`firestore.rules`](../firestore.rules) and publish. This is what keeps each person's data private.
6. **Project settings > Your apps:** add a **Web app** and copy its config into [`site/config.js`](../site/config.js):

```js
export const firebase = { apiKey: '…', authDomain: '…', projectId: '…', appId: '…' };
```

These four values are safe to publish.

## 2. Email alerts

1. Create a free [Brevo](https://www.brevo.com) account, verify a sender address, and create an API key.
2. In Firebase, **Project settings > Service accounts**, generate a new private key. **This file is a password to your whole database. Never commit it or share it.**
3. In your GitHub repository, **Settings > Secrets and variables > Actions**:
   - Secret `FIREBASE_SERVICE_ACCOUNT`: the whole contents of that file. Then delete the file.
   - Secret `BREVO_API_KEY`: your Brevo key.
   - Variable `EMAIL_FROM`: your verified sender address.

Emails go out on the first check after 8 AM India time, and only to people with something new that suits them. Brevo's free plan has a daily sending limit, so check it as you grow. Sending from your own domain makes emails far less likely to land in spam.
