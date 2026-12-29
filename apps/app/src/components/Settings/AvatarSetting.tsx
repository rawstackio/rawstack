import React, { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, StyleSheet, View } from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { toByteArray } from 'base64-js';
import { MediaMimeType } from '@rawstack/api-client';
import type MediaModel from '../../lib/model/MediaModel';
import UserModel from '../../lib/model/UserModel';
import Api from '../../lib/api/Api';
import { useAuth } from '../../lib/context/AuthContext';
import User from '../Icon/Items/User';
import ThemeAwareText from '../Text/Text';
import SettingsRow from './SettingsRow';

const MIME_TYPES = Object.values(MediaMimeType).filter(type => type.startsWith('image/'));
const MAX_SIZE = 10 * 1024 * 1024;

interface Props {
  userId: string;
  mediaId?: string | null;
  avatar?: MediaModel;
}

export default function AvatarSetting({ userId, mediaId, avatar }: Props) {
  const [savedAvatar, setSavedAvatar] = useState<MediaModel | null>();
  const [failedUrl, setFailedUrl] = useState<string>();
  // The picked photo's local file, shown straight away and kept after upload so it doesn't flicker while the
  // processed CDN image loads.
  const [previewUri, setPreviewUri] = useState<string>();
  const [isUploading, setIsUploading] = useState(false);
  // Guards against re-entry while the picker is open, without showing an upload state yet.
  const isBusy = useRef(false);
  const { refreshUser } = useAuth();
  const displayedUrl = previewUri ?? (savedAvatar === undefined ? avatar : savedAvatar)?.previewUrl;
  const hasAvatar = Boolean(previewUri) || (savedAvatar !== null && Boolean(displayedUrl || mediaId));

  async function onSelectPhoto() {
    if (isBusy.current) return;

    isBusy.current = true;
    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: 1,
        maxWidth: 1024,
        maxHeight: 1024,
        quality: 0.8,
        assetRepresentationMode: 'compatible',
        includeBase64: true,
      });
      if (result.didCancel) return;
      const photo = result.assets?.[0];
      if (result.errorCode || !photo) throw new Error('Photo selection failed');

      const mimeType = MIME_TYPES.find(type => type === photo.type);
      if (!photo.base64 || !mimeType || photo.base64.length > 4 * Math.ceil(MAX_SIZE / 3)) {
        Alert.alert('Choose a supported photo', 'Select a JPEG, PNG, WebP, or GIF image up to 10 MB.');
        return;
      }

      const body = toByteArray(photo.base64);
      const fileSize = body.byteLength;
      if (!fileSize || fileSize > MAX_SIZE) {
        Alert.alert('Choose a smaller photo', 'Profile photos can be up to 10 MB.');
        return;
      }

      setIsUploading(true);
      if (photo.uri) setPreviewUri(photo.uri);
      const { data } = await Api.media.createFileAccess({
        access: 'upload',
        path: `avatar.${mimeType.split('/')[1]}`,
        mimeType,
        fileSize,
      });
      const upload = data.item;

      const response = await fetch(upload.url, { method: 'PUT', headers: upload.headers, body });
      if (!response.ok) throw new Error('Upload failed');

      const { data: registered } = await Api.media.createMedia({
        title: 'Profile photo',
        path: upload.path,
        mimeType,
        fileSize,
      });
      const { data: saved } = await Api.user.updateUser(userId, { mediaId: registered.item.id });
      setSavedAvatar(UserModel.createFromApiUser(saved.item, saved.included).avatar ?? null);
      await refreshUser().catch(() => {});
    } catch {
      setPreviewUri(undefined);
      Alert.alert('Could not upload your profile photo', 'Try again.');
    } finally {
      isBusy.current = false;
      setIsUploading(false);
    }
  }

  async function removeAvatar() {
    if (isBusy.current) return;
    isBusy.current = true;
    setIsUploading(true);
    try {
      await Api.user.updateUser(userId, { mediaId: null });
      setSavedAvatar(null);
      setPreviewUri(undefined);
      await refreshUser().catch(() => {});
    } catch {
      Alert.alert('Could not remove your profile photo', 'Try again.');
    } finally {
      isBusy.current = false;
      setIsUploading(false);
    }
  }

  return (
    <>
      <SettingsRow label={isUploading ? 'Updating…' : 'Profile photo'} icon={User} top onPress={onSelectPhoto}>
        <View style={styles.right}>
          {isUploading && <ActivityIndicator size="small" accessibilityLabel="Uploading profile photo" />}
          {displayedUrl && displayedUrl !== failedUrl ? (
            <Image
              source={{ uri: displayedUrl }}
              style={[styles.avatar, isUploading && styles.uploading]}
              accessibilityLabel="Profile photo"
              onError={() => setFailedUrl(displayedUrl)}
            />
          ) : (
            !isUploading && <ThemeAwareText>Add photo</ThemeAwareText>
          )}
        </View>
      </SettingsRow>
      {hasAvatar && !isUploading && <SettingsRow label="Remove photo" icon={User} onPress={removeAvatar} />}
    </>
  );
}

const styles = StyleSheet.create({
  right: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatar: { width: 36, height: 36, borderRadius: 18 },
  uploading: { opacity: 0.5 },
});
