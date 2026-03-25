/**
 * @module module-utils
 * @description 可配置模块工具集
 *
 * module-utils 是 NestJS 提供的一组工具，用于简化动态可配置模块的创建。
 * 它大幅减少了创建动态模块所需的样板代码。
 *
 * 核心组件：
 * - ConfigurableModuleBuilder: 构建器类，用于创建可配置模块
 * - ConfigurableModuleHost: 构建器返回的宿主对象
 * - ConfigurableModuleAsyncOptions: 异步配置选项接口
 *
 * @example 完整示例：创建可配置的 HTTP 客户端模块
 * ```typescript
 * // ============ http-module-options.interface.ts ============
 * export interface HttpModuleOptions {
 *   baseUrl: string;
 *   timeout?: number;
 *   headers?: Record<string, string>;
 *   retries?: number;
 * }
 *
 * // ============ http.module-definition.ts ============
 * import { ConfigurableModuleBuilder } from '@nestjs/common';
 * import { HttpModuleOptions } from './http-module-options.interface';
 *
 * export const {
 *   ConfigurableModuleClass,
 *   MODULE_OPTIONS_TOKEN,
 *   OPTIONS_TYPE,
 *   ASYNC_OPTIONS_TYPE,
 * } = new ConfigurableModuleBuilder<HttpModuleOptions>()
 *   .setClassMethodName('forRoot')
 *   .setExtras<{ isGlobal?: boolean }>(
 *     { isGlobal: false },
 *     (definition, extras) => ({
 *       ...definition,
 *       global: extras.isGlobal,
 *     })
 *   )
 *   .build();
 *
 * // ============ http.module.ts ============
 * import { Module } from '@nestjs/common';
 * import { HttpService } from './http.service';
 * import {
 *   ConfigurableModuleClass,
 *   OPTIONS_TYPE,
 *   ASYNC_OPTIONS_TYPE,
 * } from './http.module-definition';
 *
 * @Module({
 *   providers: [HttpService],
 *   exports: [HttpService],
 * })
 * export class HttpModule extends ConfigurableModuleClass {
 *   // 可选：添加日志或验证
 *   static forRoot(options: typeof OPTIONS_TYPE) {
 *     console.log(`[HttpModule] Configuring with baseUrl: ${options.baseUrl}`);
 *     return super.forRoot(options);
 *   }
 * }
 *
 * // ============ http.service.ts ============
 * import { Injectable, Inject } from '@nestjs/common';
 * import { MODULE_OPTIONS_TOKEN } from './http.module-definition';
 * import { HttpModuleOptions } from './http-module-options.interface';
 *
 * @Injectable()
 * export class HttpService {
 *   constructor(
 *     @Inject(MODULE_OPTIONS_TOKEN)
 *     private readonly options: HttpModuleOptions
 *   ) {}
 *
 *   async get<T>(path: string): Promise<T> {
 *     const url = `${this.options.baseUrl}${path}`;
 *     const response = await fetch(url, {
 *       headers: this.options.headers,
 *       signal: AbortSignal.timeout(this.options.timeout ?? 5000),
 *     });
 *     return response.json();
 *   }
 * }
 *
 * // ============ app.module.ts ============
 * import { Module } from '@nestjs/common';
 * import { ConfigModule, ConfigService } from '@nestjs/config';
 * import { HttpModule } from './http/http.module';
 *
 * @Module({
 *   imports: [
 *     ConfigModule.forRoot(),
 *
 *     // 同步配置
 *     HttpModule.forRoot({
 *       baseUrl: 'https://api.example.com',
 *       timeout: 5000,
 *       isGlobal: true,
 *     }),
 *
 *     // 或者异步配置
 *     HttpModule.forRootAsync({
 *       imports: [ConfigModule],
 *       useFactory: (configService: ConfigService) => ({
 *         baseUrl: configService.get('API_BASE_URL'),
 *         timeout: configService.get('API_TIMEOUT'),
 *         headers: {
 *           'X-API-Key': configService.get('API_KEY'),
 *         },
 *       }),
 *       inject: [ConfigService],
 *       isGlobal: true,
 *     }),
 *   ],
 * })
 * export class AppModule {}
 * ```
 */

export * from './configurable-module.builder';
export * from './interfaces';
