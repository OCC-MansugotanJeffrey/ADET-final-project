# Student Profiling App

A React Native (Expo) app where a student logs in and sees their own profile. The app talks to a PHP API in XAMPP, and the API reads the MySQL database with **mysqli**.

```
Expo app (phone)  --fetch-->  PHP API (XAMPP htdocs)  --mysqli-->  MySQL database
```

This README explains **how login works** and **how the screens are protected**. Everything about PHP and the database is in the **[API README](https://github.com/gebeOCC/adet-final-project-api#readme)**.

---

## Setup

1. Set up the PHP API first: follow the **[API setup](https://github.com/gebeOCC/adet-final-project-api#setup)**.
2. In `src/config.ts`, change the IP to **your** PC's IP address (run `ipconfig` and look for **IPv4 Address** under **Wi-Fi**):

   ```ts
   export const API_URL = "http://192.168.10.60/Student%20profiling/api";
   ```

   Don't use `localhost`. On a phone, `localhost` means the phone itself, not your PC.

3. Run the app, then scan the QR code with **Expo Go**. Your phone and PC must be on the **same Wi-Fi**.

   ```powershell
   npm install
   npx expo start
   ```

4. Log in as **`juan`** with the password **`password123`**.

---

## The screens

```
src\app\
├── _layout.tsx          ← main navigator
├── index.tsx            ← Login screen        (public: anyone can open it)
└── (tabs)\
    ├── _layout.tsx      ← tab bar + LOGIN GUARD
    ├── profile.tsx      ← Profile + Logout     (protected)
    ├── tab-one.tsx      ← empty tab            (protected)
    └── tab-two.tsx      ← empty tab            (protected)
```

- Every file in `src/app` is a screen. `index.tsx` is `/`, `profile.tsx` is `/profile`.
- `(tabs)` is a **group**: its name is not part of the address, but all screens inside it share `(tabs)/_layout.tsx`. That is where the login guard is.

---

## How token login works

The app doesn't keep a "session" like a website. Instead, the server gives the app a **token**: a long secret code that means *"this is Juan"*.

1. **Log in.** The app sends the username and password to `mobile_login.php`.
2. **Get a token.** If the password is right, the API makes a new token, saves it in the `user_tokens` table, and sends it back.
3. **Save the token.** The app saves it on the phone with `AsyncStorage`. Now the app "remembers" that you are logged in, even after you close it.
4. **Use the token.** Every request that needs to know **who** you are sends the token in a header: `Authorization: Bearer <token>`. The API looks it up in `user_tokens` and finds the user.
5. **Log out.** The app calls `logout.php` (the token is deleted on the server) and removes the token from the phone.

Each login makes its own token, so you can be logged in on several phones at once. A token expires after 30 days.

(How the API side works is in the [API README](https://github.com/gebeOCC/adet-final-project-api#how-the-token-works).)

---

## The login screen (`src/app/index.tsx`)

### If you are already logged in, skip the login screen

When the screen opens, it checks if a token is saved. If yes, it goes straight to the Profile tab:

```tsx
// If already logged in before, go straight to the tabs
useEffect(() => {
  AsyncStorage.getItem("token").then((token) => {
    if (token) {
      router.replace("/profile");
    } else {
      setChecking(false);
    }
  });
}, []);
```

### Logging in

When you press **Login**, it sends the username and password to the API. If they are right, it saves the token and opens the Profile tab:

```tsx
const response = await fetch(`${API_URL}/mobile_login.php`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ username: username, password: password }),
});
const data = await response.json();

if (data.success) {
  // Save the token so the app remembers who is logged in
  await AsyncStorage.setItem("token", data.token);
  router.replace("/profile");
} else {
  setError(data.message);   // e.g. "Invalid username or password"
}
```

`router.replace` (not `router.push`) **replaces** the login screen, so pressing Back doesn't return to it.

---

## How the screens are protected

There are two checks: one **on the phone** and one **on the server**.

### Check 1: the login guard (`src/app/(tabs)/_layout.tsx`)

Before any tab is shown, the guard checks if a token is saved on the phone. No token → back to the login screen.

```tsx
// null = still checking, true = has a token, false = not logged in
const [loggedIn, setLoggedIn] = useState<boolean | null>(null);

// Guard: every tab in this folder needs a saved login token
useEffect(() => {
  AsyncStorage.getItem("token").then((token) => {
    setLoggedIn(token !== null);
  });
}, []);

if (loggedIn === null) {
  return (
    <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
      <ActivityIndicator size="large" />
    </View>
  );
}

if (!loggedIn) {
  return <Redirect href="/" />; // back to the login screen
}
```

`AsyncStorage.getItem` takes a moment, so `loggedIn` starts as `null` and the guard shows a spinner until it knows.

Because the guard is in the `(tabs)` layout, it protects **every** screen in `(tabs)/`, including the ones you add later. You don't need to check the login in each screen.

### Check 2: the server (`src/app/(tabs)/profile.tsx`)

The guard only knows the phone **has** a token. It doesn't know if the token is still valid (it may have expired, or been deleted). Only the server knows that.

So when a screen calls the API with the token, it checks the answer. **401** means the server doesn't accept the token: remove it and go back to login.

```tsx
const token = await AsyncStorage.getItem("token");

const response = await fetch(`${API_URL}/me.php`, {
  headers: { Authorization: `Bearer ${token}` },
});

// 401 = token expired or logged out on the server: go back to login
if (response.status === 401) {
  await AsyncStorage.removeItem("token");
  router.replace("/");
  return;
}

const data = await response.json();
if (data.success) {
  setStudent(data.profile);
} else {
  // Any other error (database down, wrong query...): show it, stay logged in
  setError(data.message);
}
```

Only log out on **401**. Other errors (like *"Database connection failed"*) are server problems, not login problems, so show the message instead.

### Logging out (`src/app/(tabs)/profile.tsx`)

```tsx
async function handleLogout() {
  const token = await AsyncStorage.getItem("token");

  try {
    await fetch(`${API_URL}/logout.php`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // Even if the server can't be reached, still log out on this phone
  }

  await AsyncStorage.removeItem("token");
  router.replace("/");
}
```

### What happens when...

| Situation | What the user sees |
|---|---|
| App opens, no token saved | Login screen |
| App opens, token saved | Goes straight to the Profile tab |
| Someone opens `/profile` without a token | The guard sends them to the login screen |
| Token saved, but expired or deleted on the server | `me.php` answers 401 → token removed → login screen |
| Token is fine, but the database has a problem | The error message is shown, the user stays logged in |
| User presses Logout | Token deleted on the server and the phone → login screen |

### Adding your own screens

| You want... | Put the file in... | Example |
|---|---|---|
| A screen only for logged-in users | `src/app/(tabs)/` (then add it to the tab bar in `(tabs)/_layout.tsx`) | `(tabs)/grades.tsx` |
| A screen anyone can open | `src/app/`, next to `index.tsx` | `register.tsx` |

A protected screen that loads the user's data should send the token and handle **401** exactly like [Check 2](#check-2-the-server-srcapptabsprofiletsx). For the PHP side, see [Making your own endpoint](https://github.com/gebeOCC/adet-final-project-api#making-your-own-endpoint-for-logged-in-users).

---

## Troubleshooting

| Problem | Fix |
|---|---|
| "Cannot connect to the server" | Is Apache running? Is the IP in `src/config.ts` correct? Are your phone and PC on the same Wi-Fi? If it works on PC but not on the phone, allow **Apache HTTP Server** in Windows Defender Firewall. |
| "Invalid username or password" | Check the password. With your own database, passwords must be hashed (see the [API README](https://github.com/gebeOCC/adet-final-project-api#step-4-make-sure-passwords-are-hashed)). |
| Logged in, then sent back to login | Your token expired or was deleted. Log in again. |
| Profile says "Something went wrong" | The message comes from the API. Fix it on the PHP side (see the [API troubleshooting](https://github.com/gebeOCC/adet-final-project-api#troubleshooting)). |
| Works in Expo Go but not in an APK | Keep `usesCleartextTraffic` in `app.json`, and set the right IP in `src/config.ts` **before** building. |
| Code changes don't show | Stop the server and run `npx expo start --clear`. |
