# Setting up Leary Lions Reading

There are two parts, each done once:

1. **Put the game online** (GitHub Pages, free): about 1 minute.
2. **Connect a Google Sheet** so every Chromebook saves to the same place and teachers see every kid's progress: about 10 minutes.

Until part 2 is done, the game runs in **try-it-out mode**: it works fully, but saves only on the device you're using. That's handy for trying it yourself first.

---

## Part 1: Put the game online

1. Open https://github.com/ctabor13/leary-lions-reading/settings/pages
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Wait a minute or two. The game appears at **https://ctabor13.github.io/leary-lions-reading/**

Every later change publishes itself the same way.

---

## Part 2: Connect a Google Sheet

The Sheet is where names and scores live. It stays in your own Google account, and you can open it any time to see the raw data.

> **Which Google account?** Use one that is allowed to publish a web app to **"Anyone"**. Many school districts turn that off for school accounts. If you don't see the "Anyone" choice in step 7, use a personal Gmail account instead, or ask your tech office to allow it.

1. Go to **https://sheets.new** to make a new blank Google Sheet. Name it **Leary Lions Reading Data**.
2. In the Sheet's menu, click **Extensions → Apps Script**. A code editor opens in a new tab.
3. Delete everything in the editor.
4. Open **https://raw.githubusercontent.com/ctabor13/leary-lions-reading/main/apps-script/Code.gs**, select all of it (Ctrl+A), copy it (Ctrl+C), and paste it into the editor (Ctrl+V). Click the 💾 **Save** icon.
5. In the toolbar, pick **setup** from the function dropdown and click **▶ Run**.
   - Google asks for permission. Click **Review permissions**, choose your account.
   - You'll see "Google hasn't verified this app". That's expected, because it's your own script: click **Advanced → Go to (your project) (unsafe) → Allow**.
   - Back in the Sheet, you'll now see tabs: Classes, Students, Groups, Assignments, Stories, Results.
6. Click **Deploy → New deployment**. Click the ⚙️ gear next to "Select type" and choose **Web app**.
7. Set:
   - **Execute as:** Me
   - **Who has access:** Anyone
8. Click **Deploy**, then copy the **Web app URL** (it ends in `/exec`).
9. Send that URL to Claude (or paste it into `API_URL` in `src/config.ts`). Once it's in, the game uses your Sheet on every device.

### Later: updating the Sheet script

If the game's server code changes, repeat step 4 (paste the new `Code.gs`), then **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy**. The URL stays the same.

---

## Using it in class

1. Open the game and tap **🍎 Teacher** (top right), then **Make a new class**. Pick a passcode only you know.
2. On **Settings**, copy the **link for your students** and post it in Google Classroom, or add it to a Google Site with **Insert → Embed → By URL**. That link opens straight to your class.
3. Add students on the **Students** tab (or let kids add themselves by typing their first name).
4. Make **Groups**, then **Assignments** for the class, a group, or individual kids. Kids see them as missions.
5. Turn the **computer reader** on or off per child on the **Students** tab.
6. Check **Reports** for progress over time. **Download CSV** opens in Google Sheets or Excel; **Print** makes a clean page for conferences.

Several teachers can share one Sheet: each teacher makes their own class with their own passcode and sees only their own students.

## Privacy

- Kids enter a **first name only** and pick an animal, never a photo.
- Names and scores are stored only in the Google Sheet above, in the account you chose.
- The game's code (this repository) contains no student data.
- Check with your district's tech office before using any new tool with students, as you would with any app.
