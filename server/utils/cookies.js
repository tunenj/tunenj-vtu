// utils/cookies.js

const options = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/',
});

// Set access token cookie

export const setAccessCookie = (
  res,
  accessToken
) => {
  res.cookie('accessToken', accessToken, {
    ...options(),
    maxAge: 10 * 60 * 1000,
  });
};

// Set authentication cookies

export const setAuthCookies = (
  res,
  accessToken,
  refreshToken
) => {
  setAccessCookie(res, accessToken);

  res.cookie('refreshToken', refreshToken, {
    ...options(),
    path: '/api/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
};

// Clear authentication cookies

export const clearAuthCookies = (res) => {
  res.clearCookie('accessToken', options());

  res.clearCookie('refreshToken', {
    ...options(),
    path: '/api/auth',
  });
};