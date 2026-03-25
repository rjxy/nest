/**
 * 模块初始化生命周期钩子接口
 *
 * @description
 * 该接口定义了在 NestJS 模块初始化完成后调用的方法。
 * 此钩子在模块的所有依赖项都已解析并注入后触发，
 * 是进行模块级别初始化操作的理想时机。
 *
 * 这是生命周期钩子的执行顺序（启动阶段）：
 * 1. `onModuleInit()` - 模块初始化时（本接口）
 * 2. `onApplicationBootstrap()` - 应用启动完成时
 *
 * @usageNotes
 * ### 使用场景
 * - 初始化模块级别的配置
 * - 建立数据库连接
 * - 加载配置文件
 * - 验证环境变量
 * - 初始化第三方 SDK
 * - 创建必要的目录结构
 *
 * ### 与构造函数的区别
 * - 构造函数：用于依赖注入，此时其他服务可能尚未完全初始化
 * - `onModuleInit`：所有依赖都已准备就绪，可以安全地调用其他服务
 *
 * ### 基本用法示例
 * ```typescript
 * import { Injectable, OnModuleInit } from '@nestjs/common';
 *
 * @Injectable()
 * export class ConfigService implements OnModuleInit {
 *   private config: Record<string, string>;
 *
 *   onModuleInit() {
 *     console.log('配置服务初始化中...');
 *     this.config = this.loadConfiguration();
 *   }
 *
 *   private loadConfiguration(): Record<string, string> {
 *     return {
 *       API_URL: process.env.API_URL || 'http://localhost:3000',
 *       DEBUG: process.env.DEBUG || 'false',
 *     };
 *   }
 *
 *   get(key: string): string {
 *     return this.config[key];
 *   }
 * }
 * ```
 *
 * ### 异步初始化示例
 * ```typescript
 * import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
 * import { DataSource } from 'typeorm';
 *
 * @Injectable()
 * export class DatabaseService implements OnModuleInit {
 *   private readonly logger = new Logger(DatabaseService.name);
 *   private dataSource: DataSource;
 *
 *   async onModuleInit(): Promise<void> {
 *     this.logger.log('正在连接数据库...');
 *
 *     this.dataSource = new DataSource({
 *       type: 'postgres',
 *       host: 'localhost',
 *       port: 5432,
 *       database: 'myapp',
 *       username: 'user',
 *       password: 'password',
 *     });
 *
 *     await this.dataSource.initialize();
 *     this.logger.log('数据库连接成功');
 *   }
 * }
 * ```
 *
 * ### 环境变量验证示例
 * ```typescript
 * import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
 *
 * @Injectable()
 * export class EnvironmentValidatorService implements OnModuleInit {
 *   private readonly logger = new Logger(EnvironmentValidatorService.name);
 *
 *   private readonly requiredVars = [
 *     'DATABASE_URL',
 *     'JWT_SECRET',
 *     'REDIS_HOST',
 *   ];
 *
 *   onModuleInit() {
 *     const missingVars: string[] = [];
 *
 *     for (const varName of this.requiredVars) {
 *       if (!process.env[varName]) {
 *         missingVars.push(varName);
 *       }
 *     }
 *
 *     if (missingVars.length > 0) {
 *       throw new Error(`缺少必要的环境变量: ${missingVars.join(', ')}`);
 *     }
 *
 *     this.logger.log('所有必要的环境变量验证通过');
 *   }
 * }
 * ```
 *
 * ### 第三方 SDK 初始化示例
 * ```typescript
 * import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
 * import Stripe from 'stripe';
 *
 * @Injectable()
 * export class PaymentService implements OnModuleInit {
 *   private readonly logger = new Logger(PaymentService.name);
 *   private stripe: Stripe;
 *
 *   async onModuleInit(): Promise<void> {
 *     const apiKey = process.env.STRIPE_SECRET_KEY;
 *
 *     if (!apiKey) {
 *       throw new Error('STRIPE_SECRET_KEY 环境变量未设置');
 *     }
 *
 *     this.stripe = new Stripe(apiKey, {
 *       apiVersion: '2023-10-16',
 *     });
 *
 *     // 验证 API 密钥是否有效
 *     try {
 *       await this.stripe.balance.retrieve();
 *       this.logger.log('Stripe SDK 初始化成功');
 *     } catch (error) {
 *       throw new Error('Stripe API 密钥验证失败');
 *     }
 *   }
 *
 *   getClient(): Stripe {
 *     return this.stripe;
 *   }
 * }
 * ```
 *
 * ### 目录初始化示例
 * ```typescript
 * import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
 * import * as fs from 'fs/promises';
 * import * as path from 'path';
 *
 * @Injectable()
 * export class StorageService implements OnModuleInit {
 *   private readonly logger = new Logger(StorageService.name);
 *   private readonly uploadDir = path.join(process.cwd(), 'uploads');
 *   private readonly tempDir = path.join(process.cwd(), 'temp');
 *
 *   async onModuleInit(): Promise<void> {
 *     // 确保必要的目录存在
 *     await fs.mkdir(this.uploadDir, { recursive: true });
 *     await fs.mkdir(this.tempDir, { recursive: true });
 *
 *     this.logger.log('存储目录初始化完成');
 *   }
 *
 *   getUploadDir(): string {
 *     return this.uploadDir;
 *   }
 * }
 * ```
 *
 * ### 使用其他服务示例
 * ```typescript
 * import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
 *
 * @Injectable()
 * export class UserSyncService implements OnModuleInit {
 *   private readonly logger = new Logger(UserSyncService.name);
 *
 *   constructor(
 *     private readonly userRepository: UserRepository,
 *     private readonly externalApiService: ExternalApiService,
 *   ) {}
 *
 *   async onModuleInit(): Promise<void> {
 *     // 此时所有依赖服务都已初始化完成，可以安全调用
 *     const localUserCount = await this.userRepository.count();
 *     const remoteUserCount = await this.externalApiService.getUserCount();
 *
 *     this.logger.log(`本地用户数: ${localUserCount}, 远程用户数: ${remoteUserCount}`);
 *
 *     if (localUserCount !== remoteUserCount) {
 *       this.logger.warn('用户数据不同步，需要进行同步操作');
 *     }
 *   }
 * }
 * ```
 *
 * @see https://docs.nestjs.com/fundamentals/lifecycle-events
 * @see OnModuleDestroy
 * @see OnApplicationBootstrap
 *
 * @publicApi
 */
export interface OnModuleInit {
  /**
   * 模块初始化完成后执行的方法
   *
   * @returns 可以返回 Promise 以支持异步操作，NestJS 会等待 Promise 完成后再继续初始化流程
   */
  onModuleInit(): any;
}
