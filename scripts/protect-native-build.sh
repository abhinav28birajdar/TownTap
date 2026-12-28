#!/usr/bin/env bash
# Keep unsigned verification builds private, even in a public repository.
set -euo pipefail
if [ -z "${RECIPIENT_CERT:-}" ]; then
  echo 'Compile-only run. No artifact requested.'
  exit 0
fi
cert="$RUNNER_TEMP/recipient.pem"
node -e 'const fs=require("node:fs"); const {X509Certificate}=require("node:crypto");
  const cert = new X509Certificate(Buffer.from(process.env.RECIPIENT_CERT,"base64"));
  if (cert.publicKey.asymmetricKeyType !== "rsa" || cert.publicKey.asymmetricKeyDetails.modulusLength < 3072 ||
      Date.now() >= Date.parse(cert.validTo) || Date.now() < Date.parse(cert.validFrom)) throw Error("Invalid build recipient");
  fs.writeFileSync(process.argv[1], cert.toString());' "$cert"
tar -cf - "$@" | openssl cms -encrypt -stream -binary -aes256 -outform DER -out "$RUNNER_TEMP/verification.cms" "$cert"
shasum -a 256 "$RUNNER_TEMP/verification.cms"
