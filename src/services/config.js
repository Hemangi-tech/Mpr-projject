const config = {
  appwriteUrl: String(import.meta.env.VITE_REACT_APPWRITE_URL),
  appwriteProjectID: String(import.meta.env.VITE_REACT_APPWRITE_PROJECT_ID),
  appwriteDatabaseID: String(import.meta.env.VITE_REACT_APPWRITE_DATABASE_ID),
  appwriteUsersCollectionID: String(
    import.meta.env.VITE_REACT_APPWRITE_USERS_COLLECTION_ID
  ),
  apiBaseUrl: String(import.meta.env.VITE_API_BASE_URL), // backend URL
};

export default config;
