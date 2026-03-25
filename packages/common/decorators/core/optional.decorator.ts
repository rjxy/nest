/**
 * @fileoverview Optional 可选依赖装饰器
 *
 * @Optional() 装饰器用于标记一个依赖为可选的。
 * 当依赖不存在时，IoC 容器不会抛出错误，而是注入 undefined。
 *
 * 使用场景:
 * - 依赖项可能不存在的情况（如可选配置）
 * - 第三方库可能未安装的情况
 * - 渐进式功能增强
 * - 条件性服务注入
 *
 * 元数据存储:
 * - OPTIONAL_DEPS_METADATA: 存储可选的构造函数参数索引
 * - OPTIONAL_PROPERTY_DEPS_METADATA: 存储可选的属性名
 */

import {
  OPTIONAL_DEPS_METADATA,
  OPTIONAL_PROPERTY_DEPS_METADATA,
} from '../../constants';
import { isUndefined } from '../../utils/shared.utils';

/**
 * @Optional() 装饰器
 *
 * 将注入的依赖标记为可选。
 * 如果依赖项在 IoC 容器中不存在，不会抛出错误，而是注入 undefined。
 *
 * 工作原理:
 * 1. 将参数索引或属性名添加到可选依赖元数据中
 * 2. IoC 容器在解析依赖时检查这个元数据
 * 3. 如果是可选依赖且找不到 Provider，返回 undefined 而不是抛错
 *
 * 重要提示:
 * - 通常与 @Inject() 配合使用
 * - 代码中需要处理 undefined 的情况
 * - 支持构造函数参数和属性注入两种模式
 *
 * @returns PropertyDecorator & ParameterDecorator 属性和参数装饰器
 *
 * @example
 * ```typescript
 * // 场景1: 可选的配置服务
 *
 * @Injectable()
 * export class EmailService {
 *   constructor(
 *     @Optional()
 *     @Inject('EMAIL_CONFIG')
 *     private readonly config?: EmailConfig,
 *   ) {}
 *
 *   sendEmail(to: string, subject: string, body: string) {
 *     // 如果没有配置，使用默认值
 *     const host = this.config?.host ?? 'localhost';
 *     const port = this.config?.port ?? 25;
 *     // ... 发送邮件逻辑
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景2: 可选的第三方服务
 *
 * @Injectable()
 * export class NotificationService {
 *   constructor(
 *     @Optional()
 *     private readonly slackService?: SlackService,
 *     @Optional()
 *     private readonly emailService?: EmailService,
 *   ) {}
 *
 *   async notify(message: string) {
 *     const promises = [];
 *
 *     // 只有当服务存在时才发送通知
 *     if (this.slackService) {
 *       promises.push(this.slackService.sendMessage(message));
 *     }
 *
 *     if (this.emailService) {
 *       promises.push(this.emailService.sendEmail('admin@example.com', 'Notification', message));
 *     }
 *
 *     if (promises.length === 0) {
 *       console.log('No notification service configured:', message);
 *       return;
 *     }
 *
 *     await Promise.all(promises);
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景3: 可选的缓存服务
 *
 * @Injectable()
 * export class ProductService {
 *   constructor(
 *     private readonly productRepository: ProductRepository,
 *     @Optional()
 *     @Inject('CACHE_MANAGER')
 *     private readonly cacheManager?: Cache,
 *   ) {}
 *
 *   async findById(id: string): Promise<Product> {
 *     // 如果缓存服务存在，先尝试从缓存获取
 *     if (this.cacheManager) {
 *       const cached = await this.cacheManager.get<Product>(`product:${id}`);
 *       if (cached) return cached;
 *     }
 *
 *     // 从数据库获取
 *     const product = await this.productRepository.findById(id);
 *
 *     // 如果缓存服务存在，写入缓存
 *     if (this.cacheManager) {
 *       await this.cacheManager.set(`product:${id}`, product, 3600);
 *     }
 *
 *     return product;
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景4: 属性注入 + 可选依赖
 *
 * @Injectable()
 * export class LoggerService {
 *   @Optional()
 *   @Inject('LOG_CONFIG')
 *   private readonly config?: LogConfig;
 *
 *   log(message: string) {
 *     const level = this.config?.level ?? 'info';
 *     const format = this.config?.format ?? 'text';
 *     // ... 日志逻辑
 *   }
 * }
 * ```
 *
 * @example
 * ```typescript
 * // 场景5: 功能开关/插件系统
 *
 * @Injectable()
 * export class PaymentService {
 *   constructor(
 *     @Optional() private readonly stripeProvider?: StripePaymentProvider,
 *     @Optional() private readonly paypalProvider?: PaypalPaymentProvider,
 *     @Optional() private readonly alipayProvider?: AlipayPaymentProvider,
 *   ) {}
 *
 *   async processPayment(method: string, amount: number) {
 *     const providers = {
 *       stripe: this.stripeProvider,
 *       paypal: this.paypalProvider,
 *       alipay: this.alipayProvider,
 *     };
 *
 *     const provider = providers[method];
 *     if (!provider) {
 *       throw new BadRequestException(`支付方式 ${method} 未配置`);
 *     }
 *
 *     return provider.charge(amount);
 *   }
 *
 *   getAvailablePaymentMethods(): string[] {
 *     const methods = [];
 *     if (this.stripeProvider) methods.push('stripe');
 *     if (this.paypalProvider) methods.push('paypal');
 *     if (this.alipayProvider) methods.push('alipay');
 *     return methods;
 *   }
 * }
 * ```
 */
export function Optional(): PropertyDecorator & ParameterDecorator {
  return (target: object, key: string | symbol | undefined, index?: number) => {
    // 判断是参数装饰器还是属性装饰器
    if (!isUndefined(index)) {
      // === 参数装饰器模式（构造函数参数）===

      // 获取已存在的可选参数索引数组
      const args = Reflect.getMetadata(OPTIONAL_DEPS_METADATA, target) || [];

      // 将当前参数索引添加到可选依赖列表
      Reflect.defineMetadata(OPTIONAL_DEPS_METADATA, [...args, index], target);
      return;
    }

    // === 属性装饰器模式（属性注入）===

    // 获取已存在的可选属性名数组
    const properties =
      Reflect.getMetadata(
        OPTIONAL_PROPERTY_DEPS_METADATA,
        target.constructor,
      ) || [];

    // 将当前属性名添加到可选依赖列表
    Reflect.defineMetadata(
      OPTIONAL_PROPERTY_DEPS_METADATA,
      [...properties, key],
      target.constructor,
    );
  };
}
