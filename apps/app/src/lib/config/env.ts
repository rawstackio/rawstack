import Config from 'react-native-config';

export const API_URL = Config.API_URL;
export const MEDIA_URL = Config.MEDIA_URL?.trim().replace(/\/+$/, '');
