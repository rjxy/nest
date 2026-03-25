/**
 * 原始请求体请求类型
 *
 * @description
 * 扩展请求对象类型，添加可选的 `rawBody` 属性。当需要访问未经解析的原始请求体时，
 * 可以使用此类型。原始请求体在某些场景下非常重要，例如验证 Webhook 签名。
 *
 * ## 使用场景
 *
 * 1. **Webhook 签名验证**: 支付平台（Stripe、PayPal）、第三方服务的 Webhook
 *    通常需要使用原始请求体计算签名来验证请求的真实性
 * 2. **自定义解析**: 处理非标准格式的请求体
 * 3. **调试**: 查看原始请求内容用于问题排查
 * 4. **内容完整性校验**: 计算请求体的哈希值或校验和
 *
 * ## 启用原始请求体
 *
 * 默认情况下，NestJS 不保留原始请求体。需要在创建应用时启用：
 *
 * @example
 * ```typescript
 * import { NestFactory } from '@nestjs/core';
 * import { AppModule } from './app.module';
 *
 * async function bootstrap() {
 *   // 启用原始请求体
 *   const app = await NestFactory.create(AppModule, {
 *     rawBody: true,  // 启用 rawBody 支持
 *   });
 *
 *   await app.listen(3000);
 * }
 * bootstrap();
 * ```
 *
 * @example
 * ```typescript
 * import { Controller, Post, Req, Headers, BadRequestException } from '@nestjs/common';
 * import { RawBodyRequest } from '@nestjs/common/interfaces';
 * import { Request } from 'express';
 * import * as crypto from 'crypto';
 *
 * @Controller('webhooks')
 * export class WebhooksController {
 *
 *   // 示例1: Stripe Webhook 签名验证
 *   @Post('stripe')
 *   handleStripeWebhook(
 *     @Req() req: RawBodyRequest<Request>,
 *     @Headers('stripe-signature') signature: string,
 *   ) {
 *     const rawBody = req.rawBody;
 *
 *     if (!rawBody) {
 *       throw new BadRequestException('原始请求体不可用');
 *     }
 *
 *     // 使用原始请求体验证 Stripe 签名
 *     const endpointSecret = 'whsec_...';
 *     try {
 *       const event = this.stripe.webhooks.constructEvent(
 *         rawBody,
 *         signature,
 *         endpointSecret
 *       );
 *       return this.processStripeEvent(event);
 *     } catch (err) {
 *       throw new BadRequestException('Webhook 签名验证失败');
 *     }
 *   }
 *
 *   // 示例2: 通用 Webhook 签名验证
 *   @Post('generic')
 *   handleGenericWebhook(
 *     @Req() req: RawBodyRequest<Request>,
 *     @Headers('x-webhook-signature') signature: string,
 *   ) {
 *     const rawBody = req.rawBody;
 *     const secret = process.env.WEBHOOK_SECRET;
 *
 *     // 计算 HMAC 签名
 *     const expectedSignature = crypto
 *       .createHmac('sha256', secret)
 *       .update(rawBody)
 *       .digest('hex');
 *
 *     if (signature !== expectedSignature) {
 *       throw new BadRequestException('签名验证失败');
 *     }
 *
 *     // 解析并处理请求体
 *     const payload = JSON.parse(rawBody.toString());
 *     return this.processWebhook(payload);
 *   }
 *
 *   // 示例3: 微信支付回调
 *   @Post('wechat-pay')
 *   handleWechatPayNotify(
 *     @Req() req: RawBodyRequest<Request>,
 *     @Headers('wechatpay-signature') signature: string,
 *     @Headers('wechatpay-timestamp') timestamp: string,
 *     @Headers('wechatpay-nonce') nonce: string,
 *   ) {
 *     const rawBody = req.rawBody;
 *
 *     // 构造待签名字符串
 *     const message = `${timestamp}\n${nonce}\n${rawBody}\n`;
 *
 *     // 验证签名
 *     const isValid = this.wechatPayService.verifySignature(
 *       message,
 *       signature
 *     );
 *
 *     if (!isValid) {
 *       throw new BadRequestException('微信支付签名验证失败');
 *     }
 *
 *     return this.processPaymentNotification(JSON.parse(rawBody.toString()));
 *   }
 *
 *   // 示例4: 内容完整性校验
 *   @Post('upload')
 *   handleUpload(
 *     @Req() req: RawBodyRequest<Request>,
 *     @Headers('content-md5') contentMd5: string,
 *   ) {
 *     const rawBody = req.rawBody;
 *
 *     // 计算 MD5 校验和
 *     const calculatedMd5 = crypto
 *       .createHash('md5')
 *       .update(rawBody)
 *       .digest('base64');
 *
 *     if (calculatedMd5 !== contentMd5) {
 *       throw new BadRequestException('内容完整性校验失败');
 *     }
 *
 *     return this.processUpload(rawBody);
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 配合守卫使用进行签名验证
 * import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
 * import { RawBodyRequest } from '@nestjs/common/interfaces';
 * import { Request } from 'express';
 *
 * @Injectable()
 * export class WebhookSignatureGuard implements CanActivate {
 *   canActivate(context: ExecutionContext): boolean {
 *     const request = context.switchToHttp().getRequest<RawBodyRequest<Request>>();
 *     const signature = request.headers['x-signature'] as string;
 *     const rawBody = request.rawBody;
 *
 *     if (!rawBody || !signature) {
 *       return false;
 *     }
 *
 *     return this.verifySignature(rawBody, signature);
 *   }
 *
 *   private verifySignature(body: Buffer, signature: string): boolean {
 *     // 验证逻辑
 *     return true;
 *   }
 * }
 *
 * // 在控制器中使用
 * @Controller('webhooks')
 * export class WebhooksController {
 *   @Post()
 *   @UseGuards(WebhookSignatureGuard)
 *   handleWebhook(@Body() payload: any) {
 *     // 签名已由守卫验证，直接处理 payload
 *     return this.processWebhook(payload);
 *   }
 * }
 * ```
 *
 * @typeParam T - 基础请求对象类型（如 Express 的 Request）
 *
 * @see NestApplicationOptions.rawBody
 * @see https://docs.nestjs.com/faq/raw-body
 * @publicApi
 */
export type RawBodyRequest<T> = T & {
  /**
   * 原始请求体
   *
   * @description
   * 未经解析的原始请求体数据，以 Buffer 形式存储。
   * 此属性为可选，只有在应用配置中启用 `rawBody: true` 时才可用。
   *
   * 注意：
   * - 只有 POST、PUT、PATCH 等带请求体的请求才有此属性
   * - GET、DELETE 等通常不携带请求体的请求，此属性为 undefined
   * - 需要在 NestFactory.create() 时设置 `rawBody: true`
   */
  rawBody?: Buffer;
};
