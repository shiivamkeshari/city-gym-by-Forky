export const firebaseConfig = {
  apiKey: "AIzaSyDSLNfgWNNI6VVTuG5157uwoB7OpLs248s",
  authDomain: "city-gym-by-forky.firebaseapp.com",
  projectId: "city-gym-by-forky",
  appId: "1:982983471302:web:509118dcae5501aba367c7"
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
