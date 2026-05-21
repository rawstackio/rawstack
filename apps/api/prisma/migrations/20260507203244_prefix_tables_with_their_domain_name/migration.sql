/*
  Warnings:

  - You are about to drop the `tokens` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `users` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropTable
DROP TABLE "tokens";

-- DropTable
DROP TABLE "users";

-- CreateTable
CREATE TABLE "user_users" (
    "internalId" SERIAL NOT NULL,
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "email" TEXT NOT NULL,
    "unverifiedEmail" TEXT,
    "hash" TEXT NOT NULL,
    "roles" "Roles"[] DEFAULT ARRAY[]::"Roles"[],

    CONSTRAINT "user_users_pkey" PRIMARY KEY ("internalId")
);

-- CreateTable
CREATE TABLE "auth_tokens" (
    "internalId" SERIAL NOT NULL,
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "rootTokenId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "userId" TEXT NOT NULL,
    "type" "TokenType" NOT NULL DEFAULT 'LOGIN',

    CONSTRAINT "auth_tokens_pkey" PRIMARY KEY ("internalId")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_users_id_key" ON "user_users"("id");

-- CreateIndex
CREATE UNIQUE INDEX "user_users_email_key" ON "user_users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "auth_tokens_id_key" ON "auth_tokens"("id");

-- CreateIndex
CREATE UNIQUE INDEX "auth_tokens_tokenHash_key" ON "auth_tokens"("tokenHash");
