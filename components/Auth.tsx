import React, { useState, useRef } from 'react';
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  updateProfile, 
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  User
} from 'firebase/auth';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { auth, storage, db } from '../services/firebase';
import { ShieldPlus, Mail, Lock, User as UserIcon, Upload, ArrowRight, Loader2, AlertCircle, Camera, CheckCircle2, LogIn, ArrowLeft } from 'lucide-react';

export const Auth: React.FC = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Verification State
  const [verificationPending, setVerificationPending] = useState(false);
  const [pendingEmail, setPendingEmail] = useState('');

  // Forgot Password State
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [resetEmailSent, setResetEmailSent] = useState(false);
  
  // Form State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setPhotoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const resetForm = () => {
    setError('');
    setLoading(false);
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setFullName('');
    setPhotoFile(null);
    setPhotoPreview(null);
    setVerificationPending(false);
    setIsForgotPassword(false);
    setResetEmailSent(false);
  };

  // Helper to ensure user exists in Firestore
  const ensureUserInFirestore = async (user: User, name: string, photoURL: string) => {
    const userRef = doc(db, 'users', user.uid);
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        name: name || user.displayName || 'Anonymous',
        email: user.email,
        photoURL: photoURL || user.photoURL || '',
        createdAt: new Date().toISOString(),
        role: 'user' // Default role
      });
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      
      // Firestore Backfill Check: If user exists in Auth but not DB (e.g. legacy or error), add them now
      try {
        await ensureUserInFirestore(user, user.displayName || '', user.photoURL || '');
      } catch (dbError) {
        console.error("Firestore sync error on login", dbError);
        // We don't block login on this, but it's good to log
      }

      // Email Verification Check
      if (!user.emailVerified) {
        // Attempt to resend verification email, ignoring error if sent too recently
        try {
            await sendEmailVerification(user);
        } catch (ignored) {
            console.log("Verification email rate limited or error", ignored);
        }
        
        // Ensure user is signed out so they can't access the app
        await signOut(auth);
        
        setPendingEmail(email);
        setVerificationPending(true);
        setLoading(false);
        return;
      }
      
      // If verified, normal flow continues (App.tsx listener picks up user)
    } catch (err: any) {
      console.error(err);
      setError("Password or Email Incorrect");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      setLoading(false);
      return;
    }

    if (password.length < 6) {
        setError("Password must be at least 6 characters");
        setLoading(false);
        return;
    }

    try {
      // 1. Create User
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      let photoURL = "";

      // 2. Upload Photo if exists
      if (photoFile) {
        try {
            const storageRef = ref(storage, `profile_photos/${user.uid}`);
            await uploadBytes(storageRef, photoFile);
            photoURL = await getDownloadURL(storageRef);
        } catch (storageErr) {
            console.warn("Photo upload failed, continuing with auth...", storageErr);
        }
      }

      // 3. Update Auth Profile
      await updateProfile(user, {
        displayName: fullName,
        photoURL: photoURL
      });

      // 4. Create Firestore Document (CRITICAL STEP)
      await setDoc(doc(db, 'users', user.uid), {
          uid: user.uid,
          name: fullName,
          email: user.email,
          photoURL: photoURL,
          createdAt: new Date().toISOString(),
          role: 'user'
      });

      // 5. Send Verification Email & Sign Out
      await sendEmailVerification(user);
      await signOut(auth);

      setPendingEmail(email);
      setVerificationPending(true);

    } catch (err: any) {
      console.error(err);
      if (err.code === 'auth/email-already-in-use') {
        setError("User already exists.");
      } else {
        setError(err.message || "Registration failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      setError("Please enter your email address.");
      return;
    }
    setLoading(true);
    setError('');
    
    try {
      await sendPasswordResetEmail(auth, email);
      setResetEmailSent(true);
    } catch (err: any) {
      console.error(err);
      if (err.code === 'auth/user-not-found') {
         setError("No account found with this email.");
      } else {
         setError(err.message || "Failed to send reset link. Please verify the email.");
      }
    } finally {
      setLoading(false);
    }
  };

  // --- Verification Screen Render ---
  if (verificationPending) {
    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex items-center justify-center p-4 font-sans animate-fade-in">
            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-md p-8 text-center border border-slate-200 dark:border-slate-700">
                <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
                    <Mail size={32} className="text-brand-navy dark:text-blue-400" />
                </div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-3">Verify your Email</h2>
                <p className="text-slate-600 dark:text-slate-300 mb-6 leading-relaxed">
                    We have sent you a verification email to <br/>
                    <span className="font-bold text-brand-navy dark:text-blue-400">{pendingEmail}</span>.
                    <br/><br/>
                    Please verify it and log in to access DrugWIZ.
                </p>
                <button
                    onClick={() => {
                        resetForm();
                        setIsLogin(true);
                    }}
                    className="w-full bg-brand-navy dark:bg-blue-600 hover:bg-brand-hover dark:hover:bg-blue-700 text-white py-3 rounded-xl shadow-lg font-bold text-sm flex items-center justify-center gap-2 transition-all"
                >
                    <LogIn size={18} />
                    Log In
                </button>
            </div>
        </div>
    );
  }

  // --- Main Auth Render ---
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex items-center justify-center p-4 font-sans animate-fade-in">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-4xl overflow-hidden flex flex-col md:flex-row border border-slate-200 dark:border-slate-700">
        
        {/* Brand Section */}
        <div className="md:w-5/12 bg-brand-navy p-8 md:p-12 text-white flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none">
             <svg className="h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
               <path d="M0 100 C 20 0 50 0 100 100 Z" fill="white" />
             </svg>
          </div>
          
          <div className="relative z-10">
            <div className="w-12 h-12 bg-white/10 backdrop-blur-sm rounded-xl flex items-center justify-center mb-6 border border-white/20">
              <ShieldPlus size={32} className="text-white" />
            </div>
            <h1 className="text-3xl font-bold mb-2">DrugWIZ</h1>
            <p className="text-blue-100 text-sm leading-relaxed opacity-90">
              Your AI-powered clinical assistant for Zimbabwean healthcare protocols. 
              Access EDLIZ guidelines, check interactions, and calculate doses instantly.
            </p>
          </div>

          <div className="mt-12 relative z-10">
             <div className="flex items-center gap-2 text-xs font-semibold text-blue-200 uppercase tracking-wider mb-2">
                Trusted By
             </div>
             <div className="flex -space-x-3">
               {[1,2,3].map(i => (
                 <div key={i} className="w-8 h-8 rounded-full border-2 border-brand-navy bg-slate-200 flex items-center justify-center text-[8px] font-bold text-slate-500 overflow-hidden">
                    <UserIcon size={12} />
                 </div>
               ))}
               <div className="w-8 h-8 rounded-full border-2 border-brand-navy bg-brand-hover flex items-center justify-center text-[10px] font-bold">
                 +2k
               </div>
             </div>
          </div>
        </div>

        {/* Form Section */}
        <div className="md:w-7/12 p-8 md:p-12 bg-white dark:bg-slate-800">
          <div className="max-w-md mx-auto">
            {isForgotPassword ? (
               // --- Forgot Password View ---
               <div className="animate-fade-in">
                  <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
                    Reset Password
                  </h2>
                  <p className="text-slate-500 dark:text-slate-400 text-sm mb-6">
                    Enter your email to receive a password reset link.
                  </p>
                  
                  {resetEmailSent ? (
                     <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 p-6 rounded-xl text-center">
                        <CheckCircle2 size={40} className="text-green-600 dark:text-green-400 mx-auto mb-3" />
                        <h3 className="font-bold text-slate-800 dark:text-white mb-2">Check your email</h3>
                        <p className="text-sm text-slate-600 dark:text-slate-300 mb-6">
                            We have sent a password change link to <br/>
                            <span className="font-bold">{email}</span>
                        </p>
                        <button
                            onClick={() => {
                                resetForm();
                                setIsLogin(true);
                            }}
                            className="w-full bg-brand-navy dark:bg-blue-600 hover:bg-brand-hover dark:hover:bg-blue-700 text-white py-3 rounded-xl shadow-lg font-bold text-sm flex items-center justify-center gap-2 transition-all"
                        >
                            Sign In
                        </button>
                     </div>
                  ) : (
                    <>
                       {error && (
                        <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl flex items-start gap-3 animate-fade-in">
                            <AlertCircle className="text-red-600 dark:text-red-400 shrink-0 mt-0.5" size={18} />
                            <div className="text-sm text-red-600 dark:text-red-400">{error}</div>
                        </div>
                       )}

                       <form onSubmit={handleResetPassword} className="space-y-4">
                          <div className="relative group">
                            <Mail className="absolute left-3 top-3 text-slate-400 group-focus-within:text-brand-navy dark:group-focus-within:text-blue-500 transition-colors" size={18} />
                            <input
                              type="email"
                              required
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              placeholder="Email Address"
                              className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-brand-navy dark:focus:ring-blue-500 text-sm text-slate-900 dark:text-white transition-all placeholder-slate-400"
                            />
                          </div>

                          <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-brand-navy dark:bg-blue-600 hover:bg-brand-hover dark:hover:bg-blue-700 text-white py-3 rounded-xl shadow-lg font-bold text-sm flex items-center justify-center gap-2 transition-all transform active:scale-[0.98]"
                          >
                            {loading ? <Loader2 className="animate-spin" size={20} /> : 'Get Reset Link'}
                          </button>
                       </form>

                       <button
                          onClick={() => {
                             setError('');
                             setIsForgotPassword(false);
                          }}
                          className="mt-6 flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-brand-navy dark:hover:text-blue-400 transition-colors mx-auto"
                        >
                          <ArrowLeft size={16} />
                          Back to Sign In
                        </button>
                    </>
                  )}
               </div>
            ) : (
              // --- Normal Login/Register View ---
              <>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-1">
                  {isLogin ? 'Welcome Back' : 'Create Account'}
                </h2>
                <p className="text-slate-500 dark:text-slate-400 text-sm mb-8">
                  {isLogin ? 'Enter your credentials to access your workspace.' : 'Join the network of modern prescribers.'}
                </p>

                {error && (
                  <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl flex items-start gap-3 animate-fade-in">
                    <AlertCircle className="text-red-600 dark:text-red-400 shrink-0 mt-0.5" size={18} />
                    <div className="text-sm">
                        <p className="font-bold text-red-700 dark:text-red-300">Authentication Error</p>
                        <p className="text-red-600 dark:text-red-400">{error}</p>
                        {error.includes("User already exists") && (
                             <button 
                                onClick={() => { setIsLogin(true); resetForm(); }}
                                className="mt-2 text-xs font-bold bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-200 px-3 py-1.5 rounded-lg hover:bg-red-200 transition-colors"
                             >
                                Sign in instead?
                             </button>
                        )}
                    </div>
                  </div>
                )}

                <form onSubmit={isLogin ? handleLogin : handleRegister} className="space-y-4">
                  
                  {!isLogin && (
                    <>
                      {/* Photo Upload */}
                      <div className="flex items-center gap-4 mb-2">
                        <div 
                            onClick={() => fileInputRef.current?.click()}
                            className="w-16 h-16 rounded-full bg-slate-100 dark:bg-slate-700 border-2 border-dashed border-slate-300 dark:border-slate-600 flex items-center justify-center cursor-pointer hover:border-brand-navy dark:hover:border-blue-500 transition-colors overflow-hidden relative group"
                        >
                            {photoPreview ? (
                                <img src={photoPreview} alt="Preview" className="w-full h-full object-cover" />
                            ) : (
                                <Camera className="text-slate-400 group-hover:text-brand-navy dark:group-hover:text-blue-400" size={24} />
                            )}
                            <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                <Upload className="text-white" size={16} />
                            </div>
                        </div>
                        <div>
                            <div className="text-sm font-bold text-slate-700 dark:text-slate-200">Profile Photo</div>
                            <div className="text-xs text-slate-500">Optional. Helps identify you on prescriptions.</div>
                        </div>
                        <input 
                            type="file" 
                            ref={fileInputRef} 
                            onChange={handlePhotoSelect} 
                            accept="image/*" 
                            className="hidden" 
                        />
                      </div>

                      <div className="relative group">
                        <UserIcon className="absolute left-3 top-3 text-slate-400 group-focus-within:text-brand-navy dark:group-focus-within:text-blue-500 transition-colors" size={18} />
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Full Name (e.g. Dr. T. Moyo)"
                          className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-brand-navy dark:focus:ring-blue-500 text-sm text-slate-900 dark:text-white transition-all placeholder-slate-400"
                        />
                      </div>
                    </>
                  )}

                  <div className="relative group">
                    <Mail className="absolute left-3 top-3 text-slate-400 group-focus-within:text-brand-navy dark:group-focus-within:text-blue-500 transition-colors" size={18} />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Email Address"
                      className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-brand-navy dark:focus:ring-blue-500 text-sm text-slate-900 dark:text-white transition-all placeholder-slate-400"
                    />
                  </div>

                  <div className="relative group">
                    <Lock className="absolute left-3 top-3 text-slate-400 group-focus-within:text-brand-navy dark:group-focus-within:text-blue-500 transition-colors" size={18} />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Password"
                      className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-brand-navy dark:focus:ring-blue-500 text-sm text-slate-900 dark:text-white transition-all placeholder-slate-400"
                    />
                  </div>
                  
                  {isLogin && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                            setError('');
                            setIsForgotPassword(true);
                        }}
                        className="text-xs font-bold text-brand-navy dark:text-blue-400 hover:underline"
                      >
                        Forgot password?
                      </button>
                    </div>
                  )}

                  {!isLogin && (
                    <div className="relative group">
                      <Lock className="absolute left-3 top-3 text-slate-400 group-focus-within:text-brand-navy dark:group-focus-within:text-blue-500 transition-colors" size={18} />
                      <input
                        type="password"
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repeat Password"
                        className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-brand-navy dark:focus:ring-blue-500 text-sm text-slate-900 dark:text-white transition-all placeholder-slate-400"
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-brand-navy dark:bg-blue-600 hover:bg-brand-hover dark:hover:bg-blue-700 text-white py-3 rounded-xl shadow-lg font-bold text-sm flex items-center justify-center gap-2 transition-all transform active:scale-[0.98]"
                  >
                    {loading ? (
                      <Loader2 className="animate-spin" size={20} />
                    ) : (
                      <>
                        <span>{isLogin ? 'Sign In' : 'Create Account'}</span>
                        <ArrowRight size={16} />
                      </>
                    )}
                  </button>
                </form>

                <div className="mt-6 text-center">
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {isLogin ? "Don't have an account?" : "Already have an account?"}
                    <button
                      onClick={() => { setIsLogin(!isLogin); resetForm(); }}
                      className="ml-2 font-bold text-brand-navy dark:text-blue-400 hover:underline outline-none"
                    >
                      {isLogin ? 'Sign Up' : 'Sign In'}
                    </button>
                  </p>
                </div>
              </>
            )}

          </div>
        </div>
      </div>
      
      {/* Footer minimal */}
      <div className="fixed bottom-4 text-center w-full text-[10px] text-slate-400 opacity-60">
        &copy; {new Date().getFullYear()} DrugWIZ. Zimbabwe EDLIZ Assistant.
      </div>
    </div>
  );
};