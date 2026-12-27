// Paste your own values here (see SETUP.md). Nothing here is a password.
export const firebaseConfig = {
  apiKey: "PASTE_API_KEY",
  authDomain: "PASTE_PROJECT_ID.firebaseapp.com",
  projectId: "PASTE_PROJECT_ID",
  appId: "PASTE_APP_ID"
};

export const cloudinary = {
  cloudName: "PASTE_CLOUD_NAME",
  uploadPreset: "PASTE_UNSIGNED_PRESET_NAME"
};

export const APP = {
  name: "City Gym 2.0 Mohania",
  credit: "Made by Forky"
};

export const configOk = () =>
  !firebaseConfig.apiKey.startsWith("PASTE") &&
  !firebaseConfig.projectId.startsWith("PASTE");
