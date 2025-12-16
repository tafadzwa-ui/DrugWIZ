import React, { useState, useEffect, useRef } from 'react';
import { Region } from '../types';
import { auth, db, storage } from '../services/firebase';
import { signOut, updateProfile, deleteUser } from 'firebase/auth';
import { doc, getDoc, updateDoc, deleteDoc, onSnapshot } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { 
  Moon, Sun, Bell, MapPin, Save, Monitor, MessageSquare, 
  HelpCircle, LogOut, User as UserIcon, Camera, Loader2, Trash2,
  AlertTriangle, X, Check
} from 'lucide-react';

export interface UserSettings {
  defaultRegion: Region;
  theme: 'light' | 'dark' | 'system';
  notifications: boolean;
}

interface SettingsProps {
  settings: UserSettings;
  onSave: (newSettings: UserSettings) => void;
  onOpenFeedback?: () => void;
}

export const Settings: React.FC<SettingsProps> = ({ settings, onSave, onOpenFeedback }) => {
  const [localSettings, setLocalSettings] = useState(settings);
  const [saved, setSaved] = useState(false);
  
  // Profile State
  const [profileData, setProfileData] = useState<any>(null);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhotoFile, setEditPhotoFile] = useState<File | null>(null);
  const [editPhotoPreview, setEditPhotoPreview] = useState<string | null>(null);
  const [profileSaving, setProfileSaving] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const user = auth.currentUser;

  // Real-time listener for user profile
  useEffect(() => {
    if (!user) return;
    const userRef = doc(db, 'users', user.uid);
    
    // Use onSnapshot for real-time updates
    const unsubscribe = onSnapshot(userRef, (docSnap) => {
        if (docSnap.exists()) {
            setProfileData(docSnap.data());
            // Only update local edit name if not currently editing to avoid overwriting user input
            if (!isEditingProfile) {
                setEditName(docSnap.data().name || '');
            }
        }
    });

    return () => unsubscribe();
  }, [user, isEditingProfile]);

  const handleChange = (key: keyof UserSettings, value: any) => {
    setLocalSettings(prev => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  const handleSaveSettings = () => {
    onSave(localSettings);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleLogout = async () => {
      try {
          await signOut(auth);
      } catch (error) {
          console.error("Logout failed", error);
      }
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setEditPhotoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setEditPhotoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveProfile = async () => {
    if (!user) return;
    setProfileSaving(true);
    
    let photoURL = profileData?.photoURL || '';
    let photoUploadError = null;

    // 1. Upload new photo if selected (Isolated Try/Catch)
    if (editPhotoFile) {
        try {
            const storageRef = ref(storage, `profile_photos/${user.uid}`);
            await uploadBytes(storageRef, editPhotoFile);
            photoURL = await getDownloadURL(storageRef);
        } catch (storageErr: any) {
            console.error("Photo upload failed:", storageErr);
            photoUploadError = "Image upload failed (Storage connection error).";
            // We continue execution to save the name at least
        }
    }

    try {
        // 2. Update Firestore
        const userRef = doc(db, 'users', user.uid);
        await updateDoc(userRef, {
            name: editName,
            photoURL: photoURL
        });

        // 3. Update Auth Profile (for consistency)
        await updateProfile(user, {
            displayName: editName,
            photoURL: photoURL
        });

        setIsEditingProfile(false);
        setEditPhotoFile(null);
        setEditPhotoPreview(null);
        
        if (photoUploadError) {
             alert(`Profile updated, but: ${photoUploadError}`);
        }

    } catch (error) {
        console.error("Error updating profile:", error);
        alert("Failed to update profile completely.");
    } finally {
        setProfileSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!user) return;
    setProfileSaving(true); // Reuse loading state
    try {
        // 1. Delete Firestore Doc
        await deleteDoc(doc(db, 'users', user.uid));
        
        // 2. Delete Auth User
        await deleteUser(user);
        
        // App.tsx auth listener handles redirect
    } catch (error: any) {
        console.error("Delete account error:", error);
        if (error.code === 'auth/requires-recent-login') {
            alert("For security, please sign out and sign in again before deleting your account.");
        } else {
            alert("Failed to delete account. Please try again later.");
        }
    } finally {
        setProfileSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-in pb-10">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-brand-navy dark:text-white">Settings & Profile</h2>
      </div>

      {/* --- Profile Card --- */}
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
         <div className="h-24 bg-gradient-to-r from-brand-navy to-blue-600 dark:from-blue-900 dark:to-slate-800"></div>
         <div className="px-6 pb-6 relative">
            {/* Avatar */}
            <div className="-mt-12 mb-4 flex justify-between items-end">
                <div className="relative group">
                    <div className="w-24 h-24 rounded-full border-4 border-white dark:border-slate-800 bg-slate-200 dark:bg-slate-700 overflow-hidden flex items-center justify-center">
                        {isEditingProfile ? (
                             editPhotoPreview ? (
                                <img src={editPhotoPreview} alt="Preview" className="w-full h-full object-cover" />
                             ) : profileData?.photoURL ? (
                                <img src={profileData.photoURL} alt="Profile" className="w-full h-full object-cover opacity-50" />
                             ) : (
                                <UserIcon size={40} className="text-slate-400" />
                             )
                        ) : profileData?.photoURL ? (
                            <img src={profileData.photoURL} alt="Profile" className="w-full h-full object-cover" />
                        ) : (
                            <UserIcon size={40} className="text-slate-400" />
                        )}
                    </div>
                    {isEditingProfile && (
                        <button 
                            onClick={() => fileInputRef.current?.click()}
                            className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-full opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                        >
                            <Camera className="text-white" size={24} />
                        </button>
                    )}
                    <input type="file" ref={fileInputRef} onChange={handlePhotoSelect} className="hidden" accept="image/*" />
                </div>

                {!isEditingProfile ? (
                    <button 
                        onClick={() => setIsEditingProfile(true)}
                        className="px-4 py-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 rounded-lg text-sm font-bold text-slate-700 dark:text-slate-200 transition-colors"
                    >
                        Edit Profile
                    </button>
                ) : (
                    <div className="flex gap-2">
                         <button 
                            onClick={() => {
                                setIsEditingProfile(false);
                                setEditName(profileData?.name || '');
                                setEditPhotoFile(null);
                                setEditPhotoPreview(null);
                            }}
                            disabled={profileSaving}
                            className="p-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 rounded-lg text-slate-600 dark:text-slate-300 transition-colors"
                        >
                            <X size={18} />
                        </button>
                         <button 
                            onClick={handleSaveProfile}
                            disabled={profileSaving}
                            className="px-4 py-2 bg-brand-navy hover:bg-brand-hover text-white rounded-lg text-sm font-bold transition-colors flex items-center gap-2"
                        >
                            {profileSaving && <Loader2 size={14} className="animate-spin" />}
                            Save
                        </button>
                    </div>
                )}
            </div>

            {/* User Details */}
            <div className="space-y-1">
                {isEditingProfile ? (
                    <div className="space-y-3 max-w-sm">
                        <div>
                             <label className="text-xs font-bold text-slate-500 uppercase">Full Name</label>
                             <input 
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                className="w-full p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-600 rounded-lg outline-none focus:ring-2 focus:ring-brand-navy dark:text-white"
                             />
                        </div>
                        <div>
                             <label className="text-xs font-bold text-slate-500 uppercase">Email (Cannot be changed)</label>
                             <div className="p-2 bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-500 dark:text-slate-400 text-sm">
                                 {profileData?.email}
                             </div>
                        </div>
                    </div>
                ) : (
                    <>
                        <h3 className="text-xl font-bold text-slate-900 dark:text-white">{profileData?.name || 'User'}</h3>
                        <p className="text-sm text-slate-500 dark:text-slate-400">{profileData?.email}</p>
                        <p className="text-xs text-slate-400 dark:text-slate-500 mt-2">Member since {new Date(profileData?.createdAt || Date.now()).toLocaleDateString()}</p>
                    </>
                )}
            </div>
         </div>
      </div>

      {/* --- App Settings --- */}
      <h3 className="text-lg font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider pt-4">Preferences</h3>
      
      {/* Region Settings */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
        <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2 mb-4">
          <MapPin size={20} className="text-brand-navy dark:text-blue-400" />
          Default Clinical Region
        </h3>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
          Sets the default region for new patient prescriptions. This helps DrugWIZ prioritize local epidemiology.
        </p>
        <select
          value={localSettings.defaultRegion}
          onChange={(e) => handleChange('defaultRegion', e.target.value)}
          className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm outline-none focus:ring-2 focus:ring-brand-navy text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
        >
          {Object.values(Region).map(r => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
      </div>

      {/* Theme Settings */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
        <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2 mb-4">
          <Sun size={20} className="text-brand-navy dark:text-blue-400" />
          Appearance
        </h3>
        <div className="grid grid-cols-3 gap-3">
            <button
                onClick={() => handleChange('theme', 'light')}
                className={`p-4 rounded-lg border flex flex-col items-center gap-2 transition-all ${
                    localSettings.theme === 'light' 
                    ? 'bg-brand-navy/5 border-brand-navy text-brand-navy ring-1 ring-brand-navy dark:bg-blue-900/20 dark:border-blue-400 dark:text-blue-400' 
                    : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100 dark:bg-slate-700 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-600'
                }`}
            >
                <Sun size={24} />
                <span className="text-xs font-bold">Light</span>
            </button>
            <button
                onClick={() => handleChange('theme', 'dark')}
                className={`p-4 rounded-lg border flex flex-col items-center gap-2 transition-all ${
                    localSettings.theme === 'dark' 
                    ? 'bg-brand-navy/5 border-brand-navy text-brand-navy ring-1 ring-brand-navy dark:bg-blue-900/20 dark:border-blue-400 dark:text-blue-400' 
                    : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100 dark:bg-slate-700 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-600'
                }`}
            >
                <Moon size={24} />
                <span className="text-xs font-bold">Dark</span>
            </button>
             <button
                onClick={() => handleChange('theme', 'system')}
                className={`p-4 rounded-lg border flex flex-col items-center gap-2 transition-all ${
                    localSettings.theme === 'system' 
                    ? 'bg-brand-navy/5 border-brand-navy text-brand-navy ring-1 ring-brand-navy dark:bg-blue-900/20 dark:border-blue-400 dark:text-blue-400' 
                    : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100 dark:bg-slate-700 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-600'
                }`}
            >
                <Monitor size={24} />
                <span className="text-xs font-bold">System</span>
            </button>
        </div>
      </div>

       {/* Notifications */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
        <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2 mb-4">
          <Bell size={20} className="text-brand-navy dark:text-blue-400" />
          Notifications
        </h3>
        <div className="flex items-center justify-between">
            <div>
                <p className="font-semibold text-sm text-slate-700 dark:text-slate-200">WIZFeed Updates</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Get alerted for critical MCAZ warnings and EDLIZ updates.</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input 
                type="checkbox" 
                checked={localSettings.notifications} 
                onChange={(e) => handleChange('notifications', e.target.checked)} 
                className="sr-only peer" 
              />
              <div className="w-11 h-6 bg-slate-200 dark:bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-brand-navy dark:peer-checked:bg-blue-500"></div>
            </label>
        </div>
      </div>

      {/* Support Section */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
        <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2 mb-4">
          <HelpCircle size={20} className="text-brand-navy dark:text-blue-400" />
          Help & Feedback
        </h3>
        <div className="flex items-center justify-between">
            <div>
                <p className="font-semibold text-sm text-slate-700 dark:text-slate-200">Report an Issue</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Found an error in EDLIZ protocols or a bug? Let us know.</p>
            </div>
            <button 
              onClick={onOpenFeedback}
              className="px-4 py-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-lg text-sm font-bold transition-colors flex items-center gap-2"
            >
               <MessageSquare size={16} />
               Send Feedback
            </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
         <button 
            onClick={handleSaveSettings}
            className="w-full bg-brand-navy hover:bg-brand-hover dark:bg-blue-600 dark:hover:bg-blue-700 text-white py-4 rounded-xl shadow-lg font-bold flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
        >
            <Save size={20} />
            {saved ? 'Settings Saved!' : 'Save Preferences'}
        </button>
        
        <button 
            onClick={handleLogout}
            className="w-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 py-4 rounded-xl font-bold flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
        >
            <LogOut size={20} />
            Sign Out
        </button>
      </div>

      {/* Danger Zone */}
      <div className="pt-8 border-t border-red-100 dark:border-red-900/30">
          <h3 className="text-sm font-bold text-red-600 dark:text-red-400 uppercase mb-4">Danger Zone</h3>
          
          {showDeleteConfirm ? (
             <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-4 animate-fade-in">
                 <div className="flex items-start gap-3">
                     <AlertTriangle className="text-red-600 dark:text-red-400 shrink-0" />
                     <div>
                         <h4 className="font-bold text-red-700 dark:text-red-300">Are you absolutely sure?</h4>
                         <p className="text-sm text-red-600 dark:text-red-400 mt-1 mb-3">
                             This action cannot be undone. It will permanently delete your account and profile data.
                         </p>
                         <div className="flex gap-2">
                             <button 
                                onClick={handleDeleteAccount}
                                disabled={profileSaving}
                                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-bold transition-colors flex items-center gap-2"
                             >
                                 {profileSaving && <Loader2 size={14} className="animate-spin" />}
                                 Yes, Delete Account
                             </button>
                             <button 
                                onClick={() => setShowDeleteConfirm(false)}
                                disabled={profileSaving}
                                className="px-4 py-2 bg-white dark:bg-transparent border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 rounded-lg text-sm font-bold transition-colors"
                             >
                                 Cancel
                             </button>
                         </div>
                     </div>
                 </div>
             </div>
          ) : (
            <button 
                onClick={() => setShowDeleteConfirm(true)}
                className="text-sm font-bold text-red-500 hover:text-red-700 flex items-center gap-2"
            >
                <Trash2 size={16} />
                Delete my account permanently
            </button>
          )}
      </div>
    </div>
  );
};