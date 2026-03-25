import { HttpStatus } from '../../enums';

/**
 * HTTP 重定向响应接口
 *
 * @description
 * 定义 HTTP 重定向响应的标准结构，用于在控制器方法中返回重定向信息。
 * 当使用 `@Redirect()` 装饰器或在控制器方法中返回此接口类型的对象时，
 * NestJS 会自动处理重定向逻辑。
 *
 * ## 使用场景
 *
 * 1. **动态重定向**: 根据业务逻辑动态决定重定向目标
 * 2. **OAuth 回调**: 处理第三方认证后的重定向
 * 3. **短链接服务**: 将短链接重定向到原始 URL
 * 4. **版本迁移**: 将旧 API 重定向到新版本
 *
 * @example
 * ```typescript
 * import { Controller, Get, Redirect, HttpStatus } from '@nestjs/common';
 * import { HttpRedirectResponse } from '@nestjs/common/interfaces';
 *
 * @Controller('redirect')
 * export class RedirectController {
 *
 *   // 示例1: 使用 @Redirect 装饰器的基础重定向
 *   @Get('docs')
 *   @Redirect('https://docs.nestjs.com', HttpStatus.MOVED_PERMANENTLY)
 *   redirectToDocs() {
 *     // 如果不返回任何内容，将使用装饰器中指定的 URL
 *   }
 *
 *   // 示例2: 动态重定向 - 覆盖装饰器配置
 *   @Get('dynamic')
 *   @Redirect('https://default.com', HttpStatus.FOUND)
 *   dynamicRedirect(): HttpRedirectResponse {
 *     const targetUrl = this.determineTargetUrl();
 *     return {
 *       url: targetUrl,
 *       statusCode: HttpStatus.TEMPORARY_REDIRECT
 *     };
 *   }
 *
 *   // 示例3: 条件重定向
 *   @Get('conditional/:type')
 *   @Redirect()
 *   conditionalRedirect(@Param('type') type: string): HttpRedirectResponse {
 *     if (type === 'permanent') {
 *       return {
 *         url: 'https://new-domain.com',
 *         statusCode: HttpStatus.MOVED_PERMANENTLY  // 301
 *       };
 *     }
 *     return {
 *       url: 'https://temporary-location.com',
 *       statusCode: HttpStatus.FOUND  // 302
 *     };
 *   }
 *
 *   // 示例4: OAuth 认证回调重定向
 *   @Get('oauth/callback')
 *   oauthCallback(@Query('code') code: string): HttpRedirectResponse {
 *     // 处理 OAuth 认证码
 *     const token = this.authService.exchangeCode(code);
 *     return {
 *       url: `/dashboard?token=${token}`,
 *       statusCode: HttpStatus.FOUND
 *     };
 *   }
 *
 *   // 示例5: 短链接服务
 *   @Get('s/:shortCode')
 *   async shortLink(@Param('shortCode') shortCode: string): Promise<HttpRedirectResponse> {
 *     const originalUrl = await this.urlService.getOriginalUrl(shortCode);
 *     return {
 *       url: originalUrl,
 *       statusCode: HttpStatus.MOVED_PERMANENTLY
 *     };
 *   }
 * }
 * ```
 *
 * ## 常用重定向状态码
 *
 * | 状态码 | HttpStatus 枚举值 | 说明 |
 * |--------|-------------------|------|
 * | 301 | MOVED_PERMANENTLY | 永久重定向，资源已永久移动 |
 * | 302 | FOUND | 临时重定向（传统方式） |
 * | 303 | SEE_OTHER | 查看其他位置，常用于 POST 后重定向 |
 * | 307 | TEMPORARY_REDIRECT | 临时重定向，保持请求方法 |
 * | 308 | PERMANENT_REDIRECT | 永久重定向，保持请求方法 |
 *
 * @see Redirect 装饰器
 * @see HttpStatus 枚举
 * @publicApi
 */
export interface HttpRedirectResponse {
  /**
   * 重定向目标 URL
   *
   * @description
   * 浏览器或客户端将被重定向到的目标地址。
   * 可以是：
   * - 绝对 URL（如 'https://example.com/page'）
   * - 相对路径（如 '/dashboard' 或 '../other-page'）
   *
   * @example
   * ```typescript
   * // 绝对 URL
   * url: 'https://example.com/new-location'
   *
   * // 相对路径
   * url: '/api/v2/resource'
   *
   * // 带查询参数
   * url: '/login?returnUrl=/dashboard'
   * ```
   */
  url: string;

  /**
   * HTTP 重定向状态码
   *
   * @description
   * 指定重定向类型的 HTTP 状态码。
   * 使用 HttpStatus 枚举确保类型安全和代码可读性。
   *
   * 常见重定向状态码：
   * - 301 (MOVED_PERMANENTLY): SEO 友好的永久重定向
   * - 302 (FOUND): 最常用的临时重定向
   * - 307 (TEMPORARY_REDIRECT): 严格保持原请求方法的临时重定向
   * - 308 (PERMANENT_REDIRECT): 严格保持原请求方法的永久重定向
   */
  statusCode: HttpStatus;
}
