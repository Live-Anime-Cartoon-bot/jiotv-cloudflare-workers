<div align="center">
  <img src="https://i.ibb.co/BcjC6R8/jiotv.png" width="120">
  <h1 align="center">TS-JioTV : ReBorn</h1>
  <p align="center">PHP Script for JioTV Streaming with Catchup & Multi-Device Support</p>
  
  [![MIT License](https://img.shields.io/badge/License-MIT-green.svg)](https://github.com/mitthu786/TS-JioTV/blob/main/LICENSE)
  [![PHP Version](https://img.shields.io/badge/PHP-7.4%2B-blue.svg)](https://php.net/)
  [![Telegram Channel](https://img.shields.io/badge/Join-Telegram%20Channel-blue.svg)](https://tsneh.vercel.app/ts-tg)
</div>

---

## 🚀 Cutting-Edge Features

### 🎥 **Core Script Features:**

- 🌟 **Sleek & Modern UI**
- 📅 **7-Day Catchup TV Support**
- 🔐 **Secure OTP Login**
- 🕸️ **Built-in Proxy Support**
- 🎥 **Enhanced Channel Filters**
- 🎬 **Multi-Audio Streaming Support**
- 🌐 **Adaptive Streaming with Quality Selection**
- 💻 **Cross-Platform Compatibility (Mobile, Android TV, PC Browsers)**
- 📱 **Added Non-Apache Compatibility**

### 💖 **Next-Gen Player Features:**

- 🔍 **Powerful Search Engine**
  - **Channel-Based Search** (e.g., Sony, Zee, Star...)
  - **Genre-Based Search** (e.g., Entertainment, Kids, Movies, Music...)
  - **Language-Based Search** (e.g., Hindi, Tamil, Kannada, Odia...)

---

## 📸 Interface Previews

<div align="center">
  <h3>📱 Mobile Experience</h3>
  <img src="https://i.ibb.co/k2qY5Ny6/m-1.png" width="150" alt="Mobile Home">
  <img src="https://i.ibb.co/d4r760Rn/m-2.png" width="150" alt="Catchup">
  <img src="https://i.ibb.co/HfHnR4mG/m-3.png" alt="Mobile Catchup View" width="150">
</div>

<div align="center">
  <h3>🖥️ Desktop & TV Interface</h3>
  <img src="https://i.ibb.co/7JK6kWzx/d-1.png" alt="PC Home" width="300">
  <img src="https://i.ibb.co/B5z65DZk/d-2.png" alt="PC 7-Day Catchup" width="300">
  <img src="https://i.ibb.co/vC0SgCq1/d-3.png" alt="PC Catchup Playback" width="300">
</div>

---

## 📌 Installation Guide

### 🅰️ **Step 1: Install PHP Web Server**

#### 🔥 Android Users:

- **KSWEB PRO v3.987** (Supports up to Android 14)
- 📥 [Download APK](https://tsneh.vercel.app/ksweb_3.987.apk)

#### 🖥️ Windows & Linux Users:

- **XAMPP (Apache + PHP) [Now Support `Nginx` and `LiteSpeed`]**
- 📥 [Download XAMPP](https://www.apachefriends.org/download.html)

### 🅱️ **Step 2: Get TS-JioTV Files**

- 📥 [Download TS-JioTV ZIP](https://tsnehcors.mitthu.workers.dev/?https://github.com/mitthu786/TS-JioTV/blob/main/TS-JioTV.zip?raw=true)
- Extract files into **LocalHost `Htdocs` Root Folder**

### 🅾️ **Step 3: Start Your Server**

1. **Launch KSWEB App & Start Apache Server**
2. **Verify Apache Server is Running**
   <p align="center">
     <img src="https://i.ibb.co/GpGSP01/apache-htdoc.jpg" alt="Apache Setup" width="450">
   </p>
3. **Access TS-JioTV in Your Browser:**
   ```sh
   http://localhost:8000/TS-JioTV/
   ```
4. **Login with your credentials** 🔑
5. **Enjoy Uninterrupted JioTV Streaming!** 🎉

---

## ▶️ Playlist Streaming Support

- Use this URL for **Tivimate or OTT Navigator Players:**
  ```sh
  http://localhost:8000/TS-JioTV/app/tsjio_playlist.m3u
  ```

---

## 🌍 Proxy Support (For Users Outside India)

- **Enable Proxy:** Edit `config.ini` file in main directory as follow :-

  ```ini
  // Activate Proxy
  [settings]
  proxy=true
  ```

---

## ⭐ Star History & Popularity

## [![Star History Chart](https://api.star-history.com/svg?repos=mitthu786/TS-JioTV&type=Date)](https://www.star-history.com/#mitthu786/TS-JioTV&Date)

## 📞 Contact & Support

- 📢 **Join Our Telegram Community:** [Click Here](https://tsneh.vercel.app/ts-tg)
- ✉️ **Support & Queries:** [Email Us](mailto:techiesneh@protonmail.com)

---

<div align="center">
  <strong>© 2021-25 👨🏻‍💻 Techie Sneh</strong>
</div>


## Admin & one-hour verification update

- Admin URL: `/admin` (HTTPS required). Initial admin password is provided with the deployment instructions. Change it after first deployment by replacing `app/assets/data/admin-security/admin-password.hash` with a PHP `password_hash()` result. The supplied password is only stored as a password hash.
- Configure `SHORTLINK_API_KEY` in Admin → Shortlink API Settings. The API key is stored in the protected server-side `app/assets/data/admin-security/shortlink.json` file.
- Home-page Login, Logout and Playlist Management controls are hidden; these actions are available from the authenticated Admin dashboard. Existing channel browsing, filters, streaming and catch-up code is retained.
- Verification creation requires HTTPS and PHP cURL. The browser receives a Secure, HttpOnly, SameSite cookie. The token is bound to that browser session, consumed once, and then grants one-hour access. A shortlink click alone is not sufficient without the matching cookie and valid active token.
- Daily cleanup cron (server timezone must be Asia/Kolkata): `CRON_TZ=Asia/Kolkata` followed by `0 0 * * * /usr/bin/php /ABSOLUTE/PATH/TO/Jiotv/cron/daily_cleanup.php`. The active token table is cleared at midnight; expired access records are pruned, and one-hour expiry is also checked on every access request. Issued token hashes are retained to guarantee tokens are never reused.
- Ensure `app/assets/data/admin-security/` is writable by PHP and not publicly accessible. Apache rules are included; on Nginx, add a deny rule for `/app/assets/data/`.
- The uploaded source archive is a standalone PHP TS-JioTV project, not a WordPress site. This update modifies that supplied project and keeps its original PHP theme and features.
