/**
 * @fileoverview Redirect 重定向装饰器
 *
 * @Redirect() 装饰器用于将请求重定向到另一个 URL。
 * 支持静态 URL 和动态 URL（通过返回值覆盖）。
 *
 * HTTP 重定向状态码:
 * - 301: 永久重定向（SEO 友好，浏览器会缓存）
 * - 302: 临时重定向（默认，不缓存）
 * - 303: See Other（POST 后重定向到 GET）
 * - 307: 临时重定向（保持原请求方法）
 * - 308: 永久重定向（保持原请求方法）
 *
 * 元数据存储:
 * - REDIRECT_METADATA: 存储重定向配置（url 和 statusCode）
 */

import { REDIRECT_METADATA } from '../../constants';

/**
 * @Redirect() 装饰器
 *
 * 将请求重定向到指定的 URL。
 *
 * @param url 重定向目标 URL（默认为空字符串）
 * @param statusCode HTTP 重定向状态码（默认为 302）
 * @returns MethodDecorator 方法装饰器
 *
 * @example
 * ```typescript
 * @Controller('redirect')
 * export class RedirectController {
 *   // 基本重定向（302 临时重定向）
 *   @Get('home')
 *   @Redirect('https://example.com')
 *   redirectToHome() {
 *     // 可以不返回任何值，将直接重定向
 *   }
 *
 *   // 永久重定向（301）
 *   @Get('old-page')
 *   @Redirect('https://example.com/new-page', 301)
 *   permanentRedirect() {}
 *
 *   // 动态重定向（通过返回值覆盖 URL）
 *   @Get('dynamic')
 *   @Redirect('https://example.com')
 *   dynamicRedirect(@Query('version') version: string) {
 *     if (version === 'v2') {
 *       return { url: 'https://v2.example.com' };
 *     }
 *     // 不返回则使用装饰器中的默认 URL
 *   }
 *
 *   // 动态重定向（同时覆盖状态码）
 *   @Get('flexible')
 *   @Redirect()
 *   flexibleRedirect(@Query('destination') dest: string) {
 *     return {
 *       url: dest || 'https://default.example.com',
 *       statusCode: 307,  // 临时重定向，保持请求方法
 *     };
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 登录后重定向
 * @Controller('auth')
 * export class AuthController {
 *   @Post('login')
 *   @Redirect('/dashboard')
 *   login(@Body() loginDto: LoginDto) {
 *     const user = this.authService.validateUser(loginDto);
 *     if (!user) {
 *       return { url: '/login?error=invalid' };
 *     }
 *     // 登录成功，使用默认重定向到 /dashboard
 *   }
 *
 *   // 带回调 URL 的重定向
 *   @Get('callback')
 *   @Redirect()
 *   oauthCallback(@Query('redirect_uri') redirectUri: string) {
 *     return { url: redirectUri || '/' };
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 短链接服务
 * @Controller('s')
 * export class ShortUrlController {
 *   @Get(':code')
 *   @Redirect()
 *   redirect(@Param('code') code: string) {
 *     const originalUrl = this.urlService.getOriginalUrl(code);
 *     if (!originalUrl) {
 *       throw new NotFoundException('短链接不存在');
 *     }
 *     return { url: originalUrl, statusCode: 301 };
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 国际化重定向
 * @Controller()
 * export class I18nController {
 *   @Get()
 *   @Redirect()
 *   redirectToLocalizedHome(@Headers('accept-language') lang: string) {
 *     const locale = this.i18nService.detectLocale(lang);
 *     return { url: `/${locale}/home` };
 *   }
 * }
 * ```
 */
export function Redirect(url = '', statusCode?: number): MethodDecorator {
  return (
    target: object,
    key: string | symbol,
    descriptor: TypedPropertyDescriptor<any>,
  ) => {
    // 存储重定向配置到元数据
    // statusCode 如果未指定，NestJS 会默认使用 302
    Reflect.defineMetadata(
      REDIRECT_METADATA,
      { statusCode, url },
      descriptor.value,
    );
    return descriptor;
  };
}
