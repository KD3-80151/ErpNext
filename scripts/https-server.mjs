// Runs the built app (fast production mode) over https, so phones on the same Wi-Fi
// can use the camera. Usage: npm run build, then npm run shop
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createServer } from "node:https";
import { networkInterfaces } from "node:os";
import next from "next";

const port = Number(process.env.PORT || 3000);
const lanIp =
  Object.values(networkInterfaces())
    .flat()
    .find((a) => a && a.family === "IPv4" && !a.internal)?.address ?? "127.0.0.1";

// A certificate for this laptop. Remade when the Wi-Fi address changes.
const dir = "certificates";
const keyFile = `${dir}/key.pem`;
const certFile = `${dir}/cert.pem`;
const ipFile = `${dir}/ip.txt`;
if (!existsSync(certFile) || !existsSync(ipFile) || readFileSync(ipFile, "utf8") !== lanIp) {
  mkdirSync(dir, { recursive: true });
  execFileSync("openssl", [
    "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "825",
    "-keyout", keyFile, "-out", certFile, "-subj", `/CN=${lanIp}`,
    "-addext", `subjectAltName=IP:${lanIp},IP:127.0.0.1,DNS:localhost`,
  ], { stdio: "ignore" });
  execFileSync("sh", ["-c", `printf %s "${lanIp}" > ${ipFile} && chmod 600 ${keyFile}`]);
}

const app = next({ dev: false, hostname: lanIp, port });
const handle = app.getRequestHandler();
await app.prepare();

createServer({ key: readFileSync(keyFile), cert: readFileSync(certFile) }, (req, res) => handle(req, res)).listen(
  port,
  "0.0.0.0",
  () => {
    console.log(`\nJewellery ERP is running.`);
    console.log(`  Laptop: https://localhost:${port}`);
    console.log(`  Phone (same Wi-Fi): https://${lanIp}:${port}\n`);
  },
);
