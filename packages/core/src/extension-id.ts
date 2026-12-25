// The Spark extension's fixed identity. Chrome works the id out from the manifest's public key, so every copy built from
// this repo gets the same id on every computer, and the web app knows which extension to sign in. The key is public
// and signs nothing. If the extension moves to the Chrome Web Store it gets a new id: add that to SPARK_EXTENSION_IDS.
export const EXTENSION_KEY = "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAoisJjsOyOtRbP5TAwkFptV2MDax1PDbIErG8UkvX3uSmlMfPixXko74K9G/azCYml6TRl1MJaIVMmZhmvhWak2o9iKRDoPly8NvNsczyRVJLwy3XCXmShz+UPOnK4OAUptrPYeK5GcCzbROONaMXlLq9Akefr6iulXMFbiDSCCz8GYbOp+7rGlqL/7Lh+T2mcNTaEXWDrG8s2bh+4jE5cK57H6vh+ujgQabADY+GALZvY/oVmC5IP5tAtocVNUehKsQCDV6eAU0nMPfpEnE01zcIYkRrHZm8xDU+FCOl6yyDe+H9uaxGKDOlNdW2Gs8c1ZvPWzhzu8tiG9hWfJP17QIDAQAB";
export const EXTENSION_ID = "fdjddpgeccfhbgaonhlhkcmhjbaeifjp";
