/**
 * HTTPS 配置选项接口
 *
 * 定义创建 HTTPS 服务器时的 TLS/SSL 配置选项。
 * 这些选项对应 Node.js 的 tls 模块配置。
 *
 * @remarks
 * 在生产环境中，强烈建议使用 HTTPS 来保护数据传输安全。
 * 你可以使用自签名证书进行开发测试，但生产环境应使用 CA 签发的证书。
 *
 * @example
 * ```typescript
 * import { NestFactory } from '@nestjs/core';
 * import { AppModule } from './app.module';
 * import * as fs from 'fs';
 *
 * async function bootstrap() {
 *   // 使用证书文件创建 HTTPS 服务器
 *   const httpsOptions = {
 *     key: fs.readFileSync('./secrets/private-key.pem'),
 *     cert: fs.readFileSync('./secrets/certificate.pem'),
 *   };
 *
 *   const app = await NestFactory.create(AppModule, { httpsOptions });
 *   await app.listen(443);
 * }
 * bootstrap();
 * ```
 *
 * @example
 * ```typescript
 * // 使用 PFX 文件（包含私钥和证书）
 * const httpsOptions = {
 *   pfx: fs.readFileSync('./secrets/server.pfx'),
 *   passphrase: 'your-pfx-password',
 * };
 *
 * const app = await NestFactory.create(AppModule, { httpsOptions });
 * ```
 *
 * @example
 * ```typescript
 * // 启用客户端证书验证（双向 TLS）
 * const httpsOptions = {
 *   key: fs.readFileSync('./secrets/server-key.pem'),
 *   cert: fs.readFileSync('./secrets/server-cert.pem'),
 *   ca: fs.readFileSync('./secrets/ca-cert.pem'),  // CA 证书
 *   requestCert: true,  // 请求客户端证书
 *   rejectUnauthorized: true,  // 拒绝未授权的连接
 * };
 * ```
 *
 * @see {@link https://nodejs.org/api/tls.html | Node.js TLS 文档}
 * @publicApi
 */
export interface HttpsOptions {
  /**
   * PFX 或 PKCS12 格式的私钥和证书链
   *
   * PFX 是提供单独 key 和 cert 的替代方案。
   * PFX 通常是加密的，如果是加密的，将使用 passphrase 进行解密。
   * 可以提供多个 PFX，格式为未加密的 PFX 缓冲区数组，
   * 或 {buf: <string|buffer>, passphrase?: <string>} 对象数组。
   *
   * @example
   * ```typescript
   * pfx: fs.readFileSync('./server.pfx')
   * // 或带密码
   * pfx: {
   *   buf: fs.readFileSync('./server.pfx'),
   *   passphrase: 'password123'
   * }
   * ```
   */
  pfx?: any;

  /**
   * PEM 格式的私钥
   *
   * PEM 允许私钥被加密。加密的密钥将使用 options.passphrase 解密。
   * 可以提供使用不同算法的多个密钥，格式为未加密的密钥字符串或缓冲区数组，
   * 或 {pem: <string|buffer>, passphrase?: <string>} 对象数组。
   *
   * @example
   * ```typescript
   * key: fs.readFileSync('./private-key.pem')
   * ```
   */
  key?: any;

  /**
   * 共享密码
   *
   * 用于单个私钥和/或 PFX 的共享密码短语。
   */
  passphrase?: string;

  /**
   * PEM 格式的证书链
   *
   * 每个私钥应提供一个证书链。每个证书链应包含：
   * 1. 提供的私钥对应的 PEM 格式证书
   * 2. PEM 格式的中间证书（如果有的话），按顺序排列
   * 3. 不包含根 CA（根 CA 必须是对端预先知道的）
   *
   * 如果未提供中间证书，对端将无法验证证书，握手将失败。
   *
   * @example
   * ```typescript
   * cert: fs.readFileSync('./certificate.pem')
   * ```
   */
  cert?: any;

  /**
   * 可选的受信任 CA 证书
   *
   * 覆盖默认的受信任 CA 证书。默认信任 Mozilla 维护的知名 CA。
   * 当使用此选项明确指定 CA 时，Mozilla 的 CA 将被完全替换。
   *
   * 值可以是字符串或 Buffer，或字符串/Buffer 数组。
   * 任何字符串或 Buffer 可以包含多个连接在一起的 PEM CA。
   *
   * @example
   * ```typescript
   * // 信任自定义 CA
   * ca: fs.readFileSync('./ca-certificate.pem')
   *
   * // 信任多个 CA
   * ca: [
   *   fs.readFileSync('./ca1.pem'),
   *   fs.readFileSync('./ca2.pem'),
   * ]
   * ```
   */
  ca?: any;

  /**
   * PEM 格式的证书吊销列表 (CRL)
   *
   * 用于检查证书是否已被吊销。
   */
  crl?: any;

  /**
   * 密码套件规格
   *
   * 用于替换默认的密码套件。更多信息请参阅修改默认密码套件的文档。
   * 可以通过 tls.getCiphers() 获取允许的密码。
   * 密码名称必须大写才能被 OpenSSL 接受。
   *
   * @example
   * ```typescript
   * ciphers: 'ECDHE-RSA-AES128-GCM-SHA256:ECDHE-RSA-AES256-GCM-SHA384'
   * ```
   */
  ciphers?: string;

  /**
   * 是否优先使用服务器的密码套件偏好
   *
   * 当为 true 时，将使用服务器的密码套件偏好而不是客户端的。
   * 这会在 secureOptions 中设置 SSL_OP_CIPHER_SERVER_PREFERENCE。
   *
   * @default false
   */
  honorCipherOrder?: boolean;

  /**
   * 是否请求客户端证书
   *
   * 如果为 true，服务器将请求连接的客户端提供证书并尝试验证该证书。
   *
   * @default false
   */
  requestCert?: boolean;

  /**
   * 是否拒绝未授权的连接
   *
   * 如果不为 false，服务器将拒绝任何未使用提供的 CA 列表授权的连接。
   * 此选项仅在 requestCert 为 true 时有效。
   *
   * @default true
   */
  rejectUnauthorized?: boolean;

  /**
   * NPN 协议数组
   *
   * 可能的 NPN（Next Protocol Negotiation）协议数组或 Buffer。
   * 协议应按优先级排序。
   */
  NPNProtocols?: any;

  /**
   * SNI TLS 扩展回调函数
   *
   * 如果客户端支持 SNI TLS 扩展，将调用此函数。
   * 调用时会传递两个参数：servername 和 cb。
   * SNICallback 应调用 cb(null, ctx)，其中 ctx 是一个 SecureContext 实例。
   *
   * @example
   * ```typescript
   * SNICallback: (servername, cb) => {
   *   const ctx = tls.createSecureContext({
   *     key: fs.readFileSync(`./certs/${servername}.key`),
   *     cert: fs.readFileSync(`./certs/${servername}.cert`),
   *   });
   *   cb(null, ctx);
   * }
   * ```
   */
  SNICallback?: (servername: string, cb: (err: Error, ctx: any) => any) => any;

  /**
   * OpenSSL 安全选项
   *
   * 可选地影响 OpenSSL 协议行为，通常不需要设置。
   * 请谨慎使用！值是 OpenSSL 选项中 SSL_OP_* 选项的数字位掩码。
   */
  secureOptions?: number;
}
