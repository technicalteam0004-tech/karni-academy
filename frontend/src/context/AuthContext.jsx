import React, { createContext, useState, useEffect, useContext } from 'react';
import api from '../services/api';
import clientCache from '../services/clientCache';

const AuthContext = createContext();

const clearQuizLocalStorage = () => {
  try {
    const keys = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && (k.startsWith('quiz_session_') || k.startsWith('quiz_draft_'))) {
        keys.push(k);
      }
    }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore storage errors
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Remove any legacy tokens/user objects from localStorage (migrated to HttpOnly cookies)
    localStorage.removeItem('token');
    localStorage.removeItem('user');

    let isMounted = true;
    const hydrateSession = async () => {
      try {
        const res = await api.get('/auth/me');
        if (isMounted) {
          setUser(res.data?.user || null);
        }
      } catch {
        if (isMounted) {
          setUser(null);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    hydrateSession();

    const handleUnauthorized = () => {
      clearQuizLocalStorage();
      clientCache.clear();
      setUser(null);
    };

    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => {
      isMounted = false;
      window.removeEventListener('auth:unauthorized', handleUnauthorized);
    };
  }, []);

  const loginStudent = async (cardNo, mobileNo, password) => {
    let payload = {};
    if (typeof cardNo === 'object') {
      payload = cardNo;
    } else if (password !== undefined) {
      payload = { cardNo, rollNo: cardNo, mobileNo, password };
    } else {
      payload = { cardNo, rollNo: cardNo, password: mobileNo };
    }
    const response = await api.post('/student/login', payload);
    const { user: userData } = response.data;
    clientCache.clear();
    setUser(userData);
    return userData;
  };

  const registerStudent = async (studentData) => {
    const response = await api.post('/student/register', studentData);
    const { user: userData } = response.data;
    clientCache.clear();
    setUser(userData);
    return userData;
  };

  const loginTeacher = async (username, password) => {
    const response = await api.post('/teacher/login', { username, password });
    const { user: userData } = response.data;
    clientCache.clear();
    setUser(userData);
    return userData;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Clear local state even if network call fails
    }
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    clearQuizLocalStorage();
    clientCache.clear();
    setUser(null);
  };

  const updateUser = (updatedUserData) => {
    setUser((prev) => ({ ...prev, ...updatedUserData }));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        loginStudent,
        registerStudent,
        loginTeacher,
        logout,
        updateUser,
        isTeacher: user?.role === 'teacher',
        isStudent: user?.role === 'student',
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
