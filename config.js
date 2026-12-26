// The values Firebase shows for this project. They are meant to be public: the database rules protect everyone's stash.
window.YARN_CONFIG = {
  version: "1.22", released: "Dec 26, 2026",   // change both with every release; open apps compare this with their own
  firebase: {
    apiKey: "AIzaSyD_87rmg2731P1pACOtze8kyhvskh9Xtwg",
    authDomain: "yarn-room.firebaseapp.com",
    projectId: "yarn-room",
    appId: "1:918143567446:web:6954d79a8e2582aaf31df7"
  },
  coverKey: "6LdKMlEuAAAAAL4PhK7OzAon66-ymigdTMzX_JZF",                      // the site key from App Check, which turns on label reading and barcode lookup
  model: "gemini-3.5-flash-lite", model2: "gemini-3.1-flash-lite"     // the Google models that read labels and barcode pages
};
