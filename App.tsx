import React, { useState, useEffect } from 'react';
import { UserRole } from './types';
import Layout from './components/Layout';
import Dashboard from './components/Dashboard';
import Intelligence from './components/Intelligence';
import Analytics from './components/Analytics';
import Forecasting from './components/Forecasting';
import ErrorBoundary from './components/ErrorBoundary';
import { fetchThingSpeakData, ThingSpeakResponse } from './services/thingSpeakService';
import { 
  auth, db 
} from './firebase';
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  User
} from 'firebase/auth';
import { 
  doc, 
  getDoc, 
  setDoc, 
  serverTimestamp 
} from 'firebase/firestore';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [userRole, setUserRole] = useState<UserRole>(UserRole.RESEARCHER);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isSignUp, setIsSignUp] = useState(false);
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [authMessage, setAuthMessage] = useState({ text: '', type: 'error' });
  const [thingSpeakData, setThingSpeakData] = useState<ThingSpeakResponse | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      try {
        setUser(currentUser);
        if (currentUser) {
          // Fetch user role from Firestore
          const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
          if (userDoc.exists()) {
            setUserRole(userDoc.data().role as UserRole);
          } else {
            // If logged in but no profile exists, check if bootstrap admin
            const role = currentUser.email === "245122733122@mvsrec.edu.in" ? UserRole.ADMIN : UserRole.RESEARCHER;
            setUserRole(role);
          }
        }
      } catch (error) {
        console.error("Auth state sync error:", error);
      } finally {
        setIsAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const loadData = async () => {
      const data = await fetchThingSpeakData();
      if (data) {
        // Sanitize data: handle null values and timestamps
        const sanitizedFeeds = data.feeds.map(feed => ({
          ...feed,
          field1: feed.field1 ?? "0",
          field2: feed.field2 ?? "8.1",
          field3: feed.field3 ?? "0",
          field4: feed.field4 ?? "0",
          field5: feed.field5 ?? "0",
          field6: feed.field6 ?? "Low",
          field7: feed.field7 ?? "Unknown",
          created_at: feed.created_at || new Date().toISOString()
        }));
        setThingSpeakData({ ...data, feeds: sanitizedFeeds });
      }
    };

    loadData();
    const interval = setInterval(loadData, 60000); // Fetch every 60 seconds

    return () => clearInterval(interval);
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthMessage({ text: '', type: 'error' });
    setIsAuthLoading(true);

    try {
      if (isSignUp) {
        const userCredential = await createUserWithEmailAndPassword(auth, loginForm.email, loginForm.password);
        await sendEmailVerification(userCredential.user);
        
        const role = loginForm.email === "245122733122@mvsrec.edu.in" ? UserRole.ADMIN : UserRole.RESEARCHER;
        
        await setDoc(doc(db, 'users', userCredential.user.uid), {
          uid: userCredential.user.uid,
          email: loginForm.email,
          role: role,
          createdAt: serverTimestamp()
        });

        setAuthMessage({ text: 'Account created! Please check your email (and Spam folder) for verification.', type: 'success' });
        setIsSignUp(false);
        setLoginForm(prev => ({ ...prev, password: '' }));
      } else {
        const userCredential = await signInWithEmailAndPassword(auth, loginForm.email, loginForm.password);
        if (!userCredential.user.emailVerified) {
          setAuthMessage({ text: 'Access Restricted: Please verify your email address.', type: 'error' });
        }
      }
    } catch (error: any) {
      console.error("Auth/Firestore Error:", error);
      let message = 'Authentication failed. Please check your connection and try again.';
      
      if (error.code === 'permission-denied') {
        message = 'Database Access Denied: Profile synchronization failed. Please contact the system administrator.';
      } else {
        switch (error.code) {
          case 'auth/user-not-found':
          case 'auth/wrong-password':
          case 'auth/invalid-credential':
            message = 'Invalid credentials. Please verify your email and password.';
            break;
          case 'auth/email-already-in-use':
            message = 'This email is already registered. Please try logging in instead.';
            break;
          case 'auth/weak-password':
            message = 'Security violation: Password must be at least 6 characters.';
            break;
          case 'auth/invalid-email':
            message = 'Format error: Please enter a valid operator email.';
            break;
          case 'auth/too-many-requests':
            message = 'Security lockout: Too many failed attempts. Try again later.';
            break;
          case 'auth/network-request-failed':
            message = 'Network failure: Unable to reach the authentication server.';
            break;
          case 'auth/operation-not-allowed':
            message = 'System Error: Email/Password sign-in is not enabled in the console.';
            break;
        }
      }
      setAuthMessage({ text: message, type: 'error' });
      setLoginForm(prev => ({ ...prev, password: '' }));
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!loginForm.email) {
      setAuthMessage({ text: 'Please enter your Operator ID (Email) first.', type: 'error' });
      return;
    }
    
    setIsAuthLoading(true);
    try {
      await sendPasswordResetEmail(auth, loginForm.email);
      setAuthMessage({ text: 'Password reset link sent to your email.', type: 'success' });
    } catch (error: any) {
      setAuthMessage({ text: 'Failed to send reset link. Verify your email address.', type: 'error' });
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (user) {
      setIsAuthLoading(true);
      try {
        await sendEmailVerification(user);
        setAuthMessage({ text: 'Verification email resent. Please check your inbox and Spam folder.', type: 'success' });
      } catch (error: any) {
        setAuthMessage({ text: 'Failed to resend. Please try again later.', type: 'error' });
      } finally {
        setIsAuthLoading(false);
      }
    }
  };

  const handleCheckVerification = async () => {
    if (user) {
      setIsAuthLoading(true);
      try {
        await user.reload();
        const updatedUser = auth.currentUser;
        setUser(updatedUser);
        if (updatedUser?.emailVerified) {
          setAuthMessage({ text: 'Email verified! Accessing matrix...', type: 'success' });
        } else {
          setAuthMessage({ text: 'Email still not verified. Please check your inbox.', type: 'error' });
        }
      } catch (error) {
        setAuthMessage({ text: 'Failed to refresh status.', type: 'error' });
      } finally {
        setIsAuthLoading(false);
      }
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setActiveTab('dashboard');
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  if (!isAuthReady) {
    return (
      <div className="min-h-screen bg-[#001220] flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-[#00a8e8]/20 border-t-[#00a8e8] rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <ErrorBoundary>
        <div className="min-h-screen flex items-center justify-center p-8 relative overflow-hidden bg-transparent">
        {/* Atmospheric oceanic light beams - Azure & Amber */}
        <div className="absolute top-0 left-0 w-full h-full pointer-events-none overflow-hidden">
          <div className="absolute -top-1/3 left-[15%] w-[1.5px] bg-gradient-to-b from-[#00a8e8]/30 to-transparent h-[150vh] rotate-[20deg] blur-[2px]"></div>
          <div className="absolute top-[20%] right-[10%] w-[2.5px] bg-gradient-to-b from-[#ff9f1c]/10 to-transparent h-[150vh] -rotate-[15deg] blur-[4px]"></div>
          <div className="absolute -top-1/3 right-[30%] w-[1px] bg-gradient-to-b from-[#00a8e8]/25 to-transparent h-[150vh] rotate-[10deg] blur-[3px]"></div>
        </div>

        <div className="w-full max-w-xl z-10">
          <div className="text-center mb-16">
            <h1 className="text-7xl font-black text-[#00a8e8] tracking-tighter mb-4 drop-shadow-[0_0_40px_rgba(0,168,232,0.6)]">BlueMatrix</h1>
            <p className="text-[12px] text-[#7395ae] tracking-[0.7em] uppercase font-black opacity-60">Pollution surveillance Assisstant</p>
          </div>

          <div className="glass-card p-14 rounded-[3.5rem] shadow-[0_40px_120px_rgba(0,0,0,0.7)] border border-[#00a8e8]/20 relative overflow-hidden group">
            <div className="absolute inset-x-0 -top-px h-px bg-gradient-to-r from-transparent via-[#ff9f1c]/50 to-transparent"></div>
            
            <h2 className="text-sm font-black text-white mb-12 uppercase tracking-[0.5em] text-center opacity-80 border-b border-white/5 pb-8">
              {isSignUp ? 'Initialize New Operator' : 'Authentication Gateway'}
            </h2>
            
            <form onSubmit={handleAuth} className="space-y-10">
              {authMessage.text && (
                <div className={`p-6 border rounded-2xl text-[11px] uppercase font-black tracking-widest text-center animate-in fade-in duration-300 ${
                  authMessage.type === 'success' 
                    ? 'bg-green-500/10 border-green-500/30 text-green-500' 
                    : 'bg-red-500/10 border-red-500/30 text-red-500'
                }`}>
                  {authMessage.text}
                </div>
              )}

              {(!user || isSignUp) ? (
                <>
                  <div className="space-y-4">
                    <label className="block text-[11px] font-black text-[#7395ae] uppercase tracking-[0.4em] ml-3">Operator ID (Email)</label>
                    <input 
                      type="email" 
                      value={loginForm.email}
                      onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                      className="w-full bg-black/40 border border-white/10 rounded-[1.8rem] px-8 py-6 text-sm focus:outline-none focus:border-[#00a8e8] focus:ring-1 focus:ring-[#00a8e8]/30 transition-all text-white placeholder:opacity-20"
                      placeholder="operator@bluematrix.com"
                      required
                      disabled={isAuthLoading}
                    />
                  </div>
                  <div className="space-y-4">
                    <div className="flex justify-between items-center ml-3">
                      <label className="block text-[11px] font-black text-[#7395ae] uppercase tracking-[0.4em]">Access Key (Password)</label>
                      {!isSignUp && (
                        <button 
                          type="button"
                          onClick={handleForgotPassword}
                          className="text-[9px] font-black text-[#00a8e8] uppercase tracking-widest hover:underline"
                        >
                          Forgot Key?
                        </button>
                      )}
                    </div>
                    <input 
                      type="password" 
                      value={loginForm.password}
                      onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                      className="w-full bg-black/40 border border-white/10 rounded-[1.8rem] px-8 py-6 text-sm focus:outline-none focus:border-[#00a8e8] focus:ring-1 focus:ring-[#00a8e8]/30 transition-all text-white placeholder:opacity-20"
                      placeholder="••••••••"
                      required
                      disabled={isAuthLoading}
                    />
                  </div>

                  <button 
                    type="submit" 
                    disabled={isAuthLoading}
                    className="w-full mt-8 py-6 bg-[#00a8e8] text-[#001220] rounded-[1.8rem] font-black text-[13px] uppercase tracking-[0.5em] hover:bg-[#00d4ff] transition-all transform active:scale-95 shadow-[0_20px_50px_-10px_rgba(0,168,232,0.6)] disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isAuthLoading ? 'Processing...' : (isSignUp ? 'Register Operator' : 'Authorize Access')}
                  </button>
                </>
              ) : (
                <div className="space-y-6">
                  <div className="p-8 bg-[#00a8e8]/5 border border-[#00a8e8]/20 rounded-3xl text-center">
                    <p className="text-[#d1e3f0] text-sm font-medium mb-2">Logged in as:</p>
                    <p className="text-[#00a8e8] font-black tracking-wider">{user.email}</p>
                    <div className="mt-6 flex items-center justify-center gap-2">
                      <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                      <span className="text-[10px] font-black text-red-500 uppercase tracking-widest">Verification Pending</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4">
                    <button 
                      type="button"
                      onClick={handleCheckVerification}
                      disabled={isAuthLoading}
                      className="w-full py-5 bg-[#00a8e8] text-[#001220] rounded-2xl font-black text-[11px] uppercase tracking-[0.3em] hover:bg-[#00d4ff] transition-all disabled:opacity-50"
                    >
                      {isAuthLoading ? 'Checking...' : 'Check Verification Status'}
                    </button>
                    <button 
                      type="button"
                      onClick={handleResendVerification}
                      disabled={isAuthLoading}
                      className="w-full py-5 bg-white/5 border border-white/10 text-white rounded-2xl font-black text-[11px] uppercase tracking-[0.3em] hover:bg-white/10 transition-all disabled:opacity-50"
                    >
                      Resend Email
                    </button>
                    <button 
                      type="button"
                      onClick={handleLogout}
                      disabled={isAuthLoading}
                      className="w-full py-5 text-[#7395ae] font-black text-[10px] uppercase tracking-[0.3em] hover:text-[#ff4d4d] transition-colors"
                    >
                      Sign Out
                    </button>
                  </div>
                </div>
              )}

              <div className="text-center pt-4">
                {!user && (
                  <button 
                    type="button"
                    onClick={() => {
                      setIsSignUp(!isSignUp);
                      setAuthMessage({ text: '', type: 'error' });
                    }}
                    disabled={isAuthLoading}
                    className="text-[10px] font-black text-[#7395ae] uppercase tracking-[0.3em] hover:text-[#00a8e8] transition-colors disabled:opacity-50"
                  >
                    {isSignUp ? 'Already have an ID? Sign In' : 'New Operator? Create ID'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      </div>
      </ErrorBoundary>
    );
  }

  const renderContent = () => {
    console.log("Rendering Tab:", activeTab);
    switch(activeTab) {
      case 'dashboard': return <Dashboard thingSpeakData={thingSpeakData} />;
      case 'intelligence': return <Intelligence />;
      case 'analytics': return <Analytics thingSpeakData={thingSpeakData} />;
      case 'forecasting': return <Forecasting thingSpeakData={thingSpeakData} />;
      default: return <Dashboard thingSpeakData={thingSpeakData} />;
    }
  }

  return (
    <ErrorBoundary>
      <Layout 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        userRole={userRole}
        onLogout={handleLogout}
        isVerified={user?.emailVerified ?? false}
        thingSpeakData={thingSpeakData}
      >
        <div className="relative z-0">
          {renderContent()}
        </div>
      </Layout>
    </ErrorBoundary>
  );
};

export default App;