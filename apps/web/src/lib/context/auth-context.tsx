'use client';

import React, { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import UserModel from '../model/user-model';
import { ApiError, AuthenticationError } from '../api/exception/errors';
import { login, autoLogin, logout as logoutAction, getMe } from '@/actions/auth';

interface Auth {
  user?: UserModel;
  login: (credentials: UserCredentials) => Promise<void>;
  logout: () => Promise<void>;
  authModalIsOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  refreshUser: () => Promise<void>;
}

export type UserCredentials =
  | { email: string; password: string }
  | { email: string; refreshToken: string };

export const AuthContext = createContext({} as Auth);

const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<UserModel | undefined>();
  const [authModalIsOpen, setAuthModalIsOpen] = useState<boolean>(true);

  useEffect(() => {
    getMe()
      .then((u) => { if (u) setUser(UserModel.createFromApiUser(u.item, u.included)); })
      .catch(() => {});
  }, []);

  const openAuthModal = () => setAuthModalIsOpen(true);
  const closeAuthModal = () => setAuthModalIsOpen(false);

  const handleLogin = async (credentials: UserCredentials) => {
    const result =
      'refreshToken' in credentials
        ? await autoLogin(credentials.email, credentials.refreshToken)
        : await login(credentials.email, credentials.password);

    if (!result.ok) {
      if (result.error.statusCode === 401) {
        throw new AuthenticationError(result.error.message, 'INVALID_CREDENTIALS');
      }
      throw new ApiError(result.error.statusCode, result.error.type, result.error.message);
    }

    setUser(UserModel.createFromApiUser(result.item, result.included));
  };

  const handleLogout = async () => {
    await logoutAction();
    setUser(undefined);
  };

  const refreshUser = async () => {
    const u = await getMe();
    setUser(u ? UserModel.createFromApiUser(u.item, u.included) : undefined);
  };

  return (
    <AuthContext.Provider
      value={{
        login: handleLogin,
        logout: handleLogout,
        user,
        authModalIsOpen,
        openAuthModal,
        closeAuthModal,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export default AuthProvider;

export const useAuth = () => useContext(AuthContext);
