'use client';

import { ComponentProps, useEffect } from 'react';

import { cn } from '@/lib/utils';
import { Spinner } from '@/components/ui/spinner';
import { AlertTriangle, ThumbsUp } from 'lucide-react';
import { useVerifyEmail } from '@/hooks/auth/use-verify-email';
import { useAuth } from '@/lib/context/auth-context';
import Link from 'next/link';

interface Props extends ComponentProps<'div'> {
  token: string;
}

export function EmailVerificationForm({ className, token }: Props) {
  const { verifyEmail, isBusy, isSuccess, isError } = useVerifyEmail();
  const { user } = useAuth();

  useEffect(() => {
    verifyEmail({ token });
  }, [token, verifyEmail]);

  const renderResult = () => {
    if (isSuccess) {
      return (
        <div className={'flex flex-col items-center gap-3'}>
          <div className={'flex'}>
            <ThumbsUp />
            <p className={"ml-2"}>Success! your email has been verified</p>
          </div>
          {!user && (
            <Link href="/login" className={"underline underline-offset-4 text-sm"}>
              Login to your account
            </Link>
          )}
        </div>
      );
    }
    return (
      <div className={'flex'}>
        <AlertTriangle />
        <p className={"ml-2"}>Error! Invalid token</p>
      </div>
    );
  };

  return (
    <div className={cn('flex align-middle justify-center', className)}>{isBusy || (!isSuccess && !isError) ? <Spinner /> : renderResult()}</div>
  );
}
