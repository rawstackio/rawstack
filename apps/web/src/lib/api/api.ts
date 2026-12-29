import axios, { AxiosInstance, InternalAxiosRequestConfig, AxiosError } from 'axios';
import { Configuration, AuthenticationApi, MediaApi, UserApi } from '@rawstack/api-client';
import { Mutex, withTimeout } from 'async-mutex';
import { ApiError } from './exception/errors';

export type refreshData = {
  token: string;
  expiresAt: number;
  email: string;
};

export class Api {
  public auth!: AuthenticationApi;
  public user!: UserApi;
  public media!: MediaApi;

  private readonly axiosInstance: AxiosInstance;
  private readonly _basePath: string;
  private _accessToken?: string = undefined;
  private _refreshData?: refreshData = undefined;
  public onRefreshDataUpdated?: (accessToken?: string, data?: refreshData) => void;

  protected onRequestError = (error: AxiosError): Promise<AxiosError> => {
    return Promise.reject(error);
  };

  constructor(basePath?: string) {
    this._basePath = basePath ?? process.env.NEXT_PUBLIC_API_URL ?? '';
    this.axiosInstance = axios.create();

    this.axiosInstance.interceptors.request.use(this.preAuthorizeRequest, this.onRequestError);

    this.axiosInstance.interceptors.response.use(
      (response) => response,
      async (error: AxiosError): Promise<Error> => {
        const response = error.response
          ? (error.response.data as { code?: string; message?: string; details?: {field: string, message: string}[] })
          : { code: 'UNKNOWN_ERROR', message: 'something went wrong' };
        const statusCode = error.response ? error.response.status : 500;

        const err = new ApiError(
          statusCode,
          response.code || 'UNKNOWN_ERROR',
          response.message || 'something went wrong',
          response.details,
        );

        return Promise.reject(err);
      },
    );

    this.setUpApis();
  }

  public init(
    accessToken?: string,
    refreshData?: refreshData,
    onRefreshDataUpdated?: (accessToken?: string, data?: refreshData) => void,
  ): void {
    this._refreshData = refreshData;
    this.accessToken = accessToken;
    this.onRefreshDataUpdated = onRefreshDataUpdated;
    if (this.onRefreshDataUpdated) {
      this.onRefreshDataUpdated(accessToken, refreshData);
    }
  }

  protected setUpApis() {
    const configuration = new Configuration({
      basePath: this._basePath,
      accessToken: this._accessToken,
    });

    this.user = new UserApi(configuration, undefined, this.axiosInstance);
    this.media = new MediaApi(configuration, undefined, this.axiosInstance);
    this.auth = new AuthenticationApi(configuration, undefined, this.axiosInstance);
  }

  set accessToken(accessToken: string | undefined) {
    this._accessToken = accessToken;
    this.setUpApis();
  }

  set refreshData(data: refreshData) {
    this._refreshData = data;
  }

  get currentAccessToken(): string | undefined {
    return this._accessToken;
  }

  get needsRefresh(): boolean {
    if (!this._refreshData || !this._accessToken) return false;
    return this._refreshData.expiresAt - Date.now() < 30_000;
  }

  // Explicitly refresh the token pair and persist via onRefreshDataUpdated.
  // Returns the new access token, or null if the refresh token is invalid/revoked.
  async forceRefresh(): Promise<string | null> {
    if (!this._refreshData) return null;
    const release = await this.mutex.acquire();
    try {
      const { data } = await this.auth.createToken({
        refreshToken: this._refreshData.token,
        email: this._refreshData.email,
      });
      if ('accessToken' in data.item) {
        const accessToken = data.item.accessToken;
        this.accessToken = accessToken;
        if (data.item.refreshToken) {
          const newRefreshData: refreshData = {
            token: data.item.refreshToken,
            expiresAt: new Date(data.item.expiresAt).getTime(),
            email: this._refreshData.email,
          };
          this.refreshData = newRefreshData;
          this.onRefreshDataUpdated?.(accessToken, newRefreshData);
        } else {
          this.onRefreshDataUpdated?.(accessToken, undefined);
        }
        return accessToken;
      }
      return null;
    } catch {
      this._accessToken = undefined;
      this._refreshData = undefined;
      this.onRefreshDataUpdated?.(undefined, undefined);
      return null;
    } finally {
      release();
    }
  }

  // Clears the session (e.g. when the backend revokes the token).
  async clearSession(): Promise<void> {
    this._accessToken = undefined;
    this._refreshData = undefined;
    this.onRefreshDataUpdated?.(undefined, undefined);
  }

  private mutex = withTimeout(new Mutex(), 12000);

  protected preAuthorizeRequest = async (config: InternalAxiosRequestConfig): Promise<InternalAxiosRequestConfig> => {
    // let non authenticated request operate as usual
    if (config.headers?.Authorization) {
      if (this.mutex.isLocked()) {
        await this.mutex.waitForUnlock();
        config.headers.Authorization = `Bearer ${this._accessToken}`;
      } else {
        if (this._accessToken && this._refreshData) {
          const timeToExpiry = this._refreshData.expiresAt - Date.now();

          if (timeToExpiry < 3000) {
            const release = await this.mutex.acquire();
            try {
              const { data } = await this.auth.createToken({
                refreshToken: this._refreshData.token,
                email: this._refreshData.email,
              });

              if ('accessToken' in data.item) {
                const accessToken = data.item.accessToken;
                this.accessToken = accessToken;
                config.headers.Authorization = `Bearer ${accessToken}`;
                if (data.item.refreshToken) {
                  const newRefreshData: refreshData = {
                    token: data.item.refreshToken,
                    expiresAt: new Date(data.item.expiresAt).getTime(),
                    email: this._refreshData.email,
                  };
                  this.refreshData = newRefreshData;
                  this.onRefreshDataUpdated?.(accessToken, newRefreshData);
                } else {
                  this.onRefreshDataUpdated?.(accessToken, undefined);
                }
              }
            } catch (e: unknown) {
              console.error(e);
              // Refresh has failed
              // clear tokens
              this._accessToken = undefined;
              this._refreshData = undefined;
              if (this.onRefreshDataUpdated) {
                this.onRefreshDataUpdated(undefined, undefined);
              }
            } finally {
              release();
            }
          }
        }
      }
    }

    return config;
  };
}

// Prevents the singleton from accidentally carrying an access token.
// Any call to `DefaultApi.accessToken = x` is silently ignored — the request
// goes out without an Authorization header and receives a natural 401.
// Use a fresh `new Api()` instance for authenticated server-side calls instead.
class UnauthenticatedApi extends Api {
  override set accessToken(_: string | undefined) {}
}

// Default client for unauthenticated calls (login, register, password reset) — calls backend directly.
const unauthenticatedApi = new UnauthenticatedApi();
export default unauthenticatedApi;

