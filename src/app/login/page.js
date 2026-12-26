"use client";

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { useAuth } from '@/components/utils/Context/AuthContext';
import { authService } from '@/services/authService';

// Only allow redirects to pages on this site.
const safeNext = (value) => (value && value.startsWith('/') && !value.startsWith('//') ? value : '/');

function AuthPage() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const nextPath = safeNext(searchParams.get('next'));
    const { user } = useAuth();
    
    // UI State
    const [isMounted, setIsMounted] = useState(false);
    const [step, setStep] = useState('userType');
    const [loading, setLoading] = useState(false);
    const [individual, setIndividual] = useState(false);
    const [gstVerifying, setGstVerifying] = useState(false);
    
    // Form State
    const [formData, setFormData] = useState({
        telephone: "",
        otp: "",
        name: "",
        email: "",
        state: "",
        city: "",
        address_1: "",
        address_2: "",
        pincode: "",
        pancard: "",
        gst_no: "",
    });

    // Hydration Safe Init: Check for existing session or logged-in user
    useEffect(() => {
        setIsMounted(true);
        if (user) {
            router.replace(nextPath);
        } else {
            let savedType;
            try { savedType = sessionStorage.getItem('userType'); } catch { return; }
            if (savedType === 'business' || savedType === 'individual') {
                setIndividual(savedType === 'individual');
                setStep('phone');
            }
        }
    }, [user, router, nextPath]);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    // STEP 0: Handle User Type Selection
    const handleUserTypeSelect = (type) => {
        try { sessionStorage.setItem('userType', type); } catch { /* Session storage is optional. */ }
        setIndividual(type === 'individual');
        setFormData(prev => ({ ...prev, name: '', gst_no: '', pancard: '', otp: '' }));
        setStep('phone');
    };

    const resetUserType = () => {
        try { sessionStorage.removeItem('userType'); } catch { /* Session storage is optional. */ }
        setStep('userType');
    };

    // STEP 1: Submit Phone Number
    const handlePhoneSubmit = async (e) => {
        e.preventDefault();
        
        if (formData.telephone.length < 10) {
            return toast.error("Please enter a valid 10-digit mobile number");
        }

        setLoading(true);
        try {
            const response = await authService.login(formData.telephone);

            if (response?.next === 'otp') {
                toast.success("OTP sent to your mobile number.");
                setStep('otp');
            } else {
                toast.success("Welcome! Please complete your profile.");
                setStep('register');
            }
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to connect. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    // STEP 2: Verify OTP
    const handleVerifyOtp = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const response = await authService.verifyOtp(formData.otp);
            if (response?.success && response.user) {
                toast.success("Logged in. Loading your account...");
                // Full page load (not client navigation): pages the browser
                // prefetched while logged out (e.g. /cart cached as "go to
                // login") are thrown away, so account pages open correctly.
                window.location.assign(nextPath);
            } else {
                toast.error(response?.message || "Invalid OTP. Please try again.");
            }
        } catch (error) {
            toast.error(error.response?.data?.message || "Invalid OTP. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    // NEW: Verify GST and Autofill
    const handleVerifyGST = async () => {
        if (!formData.gst_no || formData.gst_no.length < 15) {
            return toast.error("Please enter a valid 15-character GST number");
        }

        setGstVerifying(true);
        try {
            const res = await authService.verifyGST(formData.gst_no);
            
            if (res?.response?.status === "true" && res?.response?.data?.length > 0) {
                const gstData = res.response.data[0];
                
                // Extracting PAN from GST (Characters 3 to 12)
                const derivedPan = formData.gst_no.substring(2, 12);

                setFormData(prev => ({
                    ...prev,
                    name: gstData.tradename || gstData.name || prev.name,
                    state: gstData.state || prev.state,
                    pincode: gstData.pincode || prev.pincode,
                    address_1: gstData.street || gstData.state_address || prev.address_1,
                    city: gstData.district || gstData.city || prev.city,
                    pancard: derivedPan || prev.pancard
                }));
                toast.success("GST Verified! Details autofilled.");
            } else {
                toast.error("Invalid GST Number or not found.");
            }
        } catch (error) {
            toast.error("Failed to verify GST. You can enter details manually.");
        } finally {
            setGstVerifying(false);
        }
    };

    // STEP 3: Register Submit
    const handleRegisterSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            const response = await authService.register({ ...formData, accountType: individual ? 'individual' : 'business' });

            if (response?.success && response.next === 'otp') {
                toast.success("Registered! Enter the OTP sent to your mobile to finish.");
                setStep('otp');
            } else if (response?.success) {
                toast.success("Registration received. Please log in with your mobile number.");
                setStep('phone');
            } else {
                toast.error(response?.message || "Registration failed. Please try again.");
            }
        } catch (error) {
            toast.error(error.response?.data?.message || "An error occurred during registration.");
        } finally {
            setLoading(false);
        }
    };

    // Prevent hydration mismatch flashes
    if (!isMounted) return null;

    return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
            <div className="max-w-md w-full space-y-8 bg-white p-10 rounded-2xl shadow-xl border border-gray-100">
                
                <div className="text-center">
                    <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">
                        {step === 'userType' && 'Welcome to GoRevive'}
                        {step === 'phone' && (individual ? 'Individual login' : 'Business login')}
                        {step === 'otp' && 'Verify Your Login'}
                        {step === 'register' && (individual ? 'Your details' : 'Business details')}
                    </h1>
                    {step === 'phone' && <p className="mt-2 text-sm text-gray-600">Enter your registered mobile number</p>}
                    {step === 'register' && <p className="mt-2 text-sm text-gray-600">{individual ? 'Create your GoRevive account with your name and delivery address, then verify your mobile number to sign in.' : 'Provide your GSTIN to auto-fill details.'}</p>}
                </div>

                {/* --- ACCOUNT TYPE SELECTION --- */}
                {step === 'userType' && (
                    <div className="mt-8 space-y-4">
                        <button onClick={() => handleUserTypeSelect('business')} className="w-full py-3.5 px-4 rounded-xl bg-gray-900 text-white bg-brand-blue hover:bg-brand-blue-dark shadow-md font-semibold transition-all">
                            I am a Business / Retailer
                        </button>
                        <button onClick={() => handleUserTypeSelect('individual')} className="w-full py-3.5 px-4 rounded-xl text-gray-700 bg-white border-2 border-gray-200 hover:border-brand-blue hover:text-brand-blue font-semibold transition-all">
                            I am an Individual Customer
                        </button>
                    </div>
                )}

                {/* --- PHONE INPUT STEP --- */}
                {step === 'phone' && (
                    <form className="mt-8 space-y-6" onSubmit={handlePhoneSubmit}>
                        <div>
                            <input name="telephone" type="tel" inputMode="numeric" autoComplete="tel-national" required maxLength={10} value={formData.telephone} onChange={handleChange} className="block w-full px-4 py-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-brand-blue focus:border-brand-blue outline-none transition-all" placeholder="Enter Mobile Number" />
                        </div>
                        <button type="submit" disabled={loading} className="w-full py-3 rounded-xl bg-gray-900 text-white bg-brand-blue hover:bg-brand-blue-dark shadow-md font-semibold transition-all disabled:opacity-70 disabled:cursor-not-allowed">
                            {loading ? 'Checking...' : 'Continue'}
                        </button>
                        <div className="text-center mt-4">
                            <button type="button" onClick={resetUserType} className="text-sm font-medium text-gray-500 hover:text-brand-blue">
                                ← Change Account Type
                            </button>
                        </div>
                    </form>
                )}

                {/* --- OTP VERIFICATION STEP --- */}
                {step === 'otp' && (
                    <form className="mt-8 space-y-6" onSubmit={handleVerifyOtp}>
                        <div>
                            <p className="text-sm text-gray-500 mb-2">Sent to +91 {formData.telephone}</p>
                            <input name="otp" type="text" inputMode="numeric" autoComplete="one-time-code" required maxLength={6} value={formData.otp} onChange={handleChange} className="block w-full px-4 py-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-brand-blue focus:border-brand-blue outline-none transition-all tracking-widest text-center text-lg font-bold" placeholder="• • • • • •" />
                        </div>
                        <button type="submit" disabled={loading} className="w-full py-3 rounded-xl bg-gray-900 text-white bg-brand-blue hover:bg-brand-blue-dark shadow-md font-semibold transition-all disabled:opacity-70">
                            {loading ? 'Verifying...' : 'Verify & Login'}
                        </button>
                        <div className="text-center mt-2">
                            <button type="button" onClick={() => setStep('phone')} className="text-sm font-medium text-brand-blue hover:underline">
                                Edit Phone Number
                            </button>
                        </div>
                    </form>
                )}

                {/* --- REGISTRATION STEP --- */}
                {step === 'register' && (
                    <form className="mt-8 space-y-4" onSubmit={handleRegisterSubmit}>
                        <div className="space-y-4">
                            
                            {/* GST Input with Verification Button */}
                            {!individual && <div>
                                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1 block">GST Number (Optional but recommended)</label>
                                <div className="flex gap-2">
                                    <input name="gst_no" type="text" value={formData.gst_no} onChange={handleChange} placeholder="e.g., 03CMMPS2968B1ZX" className="block w-full px-4 py-2.5 rounded-lg border border-gray-300 focus:ring-2 focus:ring-brand-blue outline-none uppercase" />
                                    <button type="button" onClick={handleVerifyGST} disabled={gstVerifying || !formData.gst_no} className="px-4 py-2.5 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-black disabled:opacity-50 whitespace-nowrap">
                                        {gstVerifying ? 'Wait...' : 'Verify'}
                                    </button>
                                </div>
                            </div>}

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-gray-100 pt-4">
                                <div className="md:col-span-2">
                                    <input name="name" type="text" required value={formData.name} onChange={handleChange} placeholder={individual ? 'Full name' : 'Business / Trade Name'} className="block w-full px-4 py-2.5 rounded-lg border border-gray-300 focus:ring-2 focus:ring-brand-blue outline-none" />
                                </div>
                                <div className="md:col-span-2">
                                    <input name="email" type="email" required value={formData.email} onChange={handleChange} placeholder={individual ? 'Email address' : 'Business email'} className="block w-full px-4 py-2.5 rounded-lg border border-gray-300 focus:ring-2 focus:ring-brand-blue outline-none" />
                                </div>
                                {!individual && <div className="md:col-span-2">
                                    <input name="pancard" type="text" required value={formData.pancard} onChange={handleChange} placeholder="PAN Card Number" className="block w-full px-4 py-2.5 rounded-lg border border-gray-300 focus:ring-2 focus:ring-brand-blue outline-none uppercase" />
                                </div>}
                                
                                {/* Address Fields */}
                                <div className="md:col-span-2">
                                    <input name="address_1" type="text" required value={formData.address_1} onChange={handleChange} placeholder="Flat, shop, building or street" className="block w-full px-4 py-2.5 rounded-lg border border-gray-300 focus:ring-2 focus:ring-brand-blue outline-none" />
                                </div>
                                <div className="md:col-span-2">
                                    <input name="address_2" type="text" value={formData.address_2} onChange={handleChange} placeholder="Locality / Landmark (Optional)" className="block w-full px-4 py-2.5 rounded-lg border border-gray-300 focus:ring-2 focus:ring-brand-blue outline-none" />
                                </div>
                                
                                <div>
                                    <input name="city" type="text" required value={formData.city} onChange={handleChange} placeholder="City" className="block w-full px-4 py-2.5 rounded-lg border border-gray-300 focus:ring-2 focus:ring-brand-blue outline-none" />
                                </div>
                                <div>
                                    <input name="pincode" type="text" required value={formData.pincode} onChange={handleChange} placeholder="PIN code" inputMode="numeric" maxLength={6} pattern="[1-9][0-9]{5}" className="block w-full px-4 py-2.5 rounded-lg border border-gray-300 focus:ring-2 focus:ring-brand-blue outline-none" />
                                </div>
                                <div className="md:col-span-2">
                                    <input name="state" type="text" required value={formData.state} onChange={handleChange} placeholder="State" className="block w-full px-4 py-2.5 rounded-lg border border-gray-300 focus:ring-2 focus:ring-brand-blue outline-none" />
                                </div>
                            </div>
                        </div>

                        <button type="submit" disabled={loading} className="w-full py-3 rounded-xl bg-gray-900 text-white hover:bg-brand-blue-dark shadow-md font-semibold mt-6 transition-all disabled:opacity-70 disabled:cursor-not-allowed">
                            {loading ? 'Registering...' : 'Complete Registration'}
                        </button>
                        
                        <div className="text-center mt-2">
                            <button type="button" onClick={() => setStep('phone')} className="text-sm font-medium text-gray-500 hover:text-brand-blue">
                                Cancel & Go Back
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}

export default function LoginPage() {
    return (
        <Suspense fallback={<div className="min-h-screen bg-gray-50" />}>
            <AuthPage />
        </Suspense>
    );
}
