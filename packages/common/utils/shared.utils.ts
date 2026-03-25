/**
 * 共享工具函数集
 *
 * 该模块提供了 NestJS 框架中广泛使用的基础工具函数。
 * 包括类型检查、路径处理和常用判断函数。
 * 这些函数是框架核心的基础设施，被其他模块大量引用。
 *
 * @module shared.utils
 *
 * @description
 * 本模块的函数分为以下几类:
 *
 * 1. 类型检查函数:
 *    - isUndefined, isNil, isObject, isPlainObject
 *    - isFunction, isString, isNumber, isSymbol, isConstructor
 *
 * 2. 集合/数组函数:
 *    - isEmpty
 *
 * 3. 路径处理函数:
 *    - addLeadingSlash, normalizePath, stripEndSlash
 *
 * @example 类型检查
 * ```typescript
 * import {
 *   isUndefined,
 *   isNil,
 *   isObject,
 *   isFunction,
 *   isString
 * } from '@nestjs/common/utils/shared.utils';
 *
 * isUndefined(undefined);  // true
 * isUndefined(null);       // false
 *
 * isNil(undefined);        // true
 * isNil(null);             // true
 * isNil('');               // false
 *
 * isObject({});            // true
 * isObject([]);            // true
 * isObject(null);          // false
 *
 * isFunction(() => {});    // true
 * isFunction(class {});    // true
 *
 * isString('hello');       // true
 * isString(123);           // false
 * ```
 *
 * @example 路径处理
 * ```typescript
 * import {
 *   addLeadingSlash,
 *   normalizePath,
 *   stripEndSlash
 * } from '@nestjs/common/utils/shared.utils';
 *
 * addLeadingSlash('users');     // '/users'
 * addLeadingSlash('/users');    // '/users'
 *
 * normalizePath('//api//v1//'); // '/api/v1'
 * normalizePath('api/v1/');     // '/api/v1'
 *
 * stripEndSlash('/api/');       // '/api'
 * stripEndSlash('/api');        // '/api'
 * ```
 */

/**
 * 检查值是否为 undefined
 *
 * 使用严格的 typeof 检查来判断值是否为 undefined。
 * 这比 === undefined 更安全，因为 undefined 可以被重新赋值（在非严格模式下）。
 *
 * @param obj - 要检查的值
 * @returns 如果值是 undefined 返回 true
 *
 * @example
 * ```typescript
 * isUndefined(undefined);  // true
 * isUndefined(void 0);     // true
 * isUndefined(null);       // false
 * isUndefined('');         // false
 * isUndefined(0);          // false
 * ```
 */
export const isUndefined = (obj: any): obj is undefined =>
  typeof obj === 'undefined';

/**
 * 检查值是否为对象
 *
 * 判断值是否为非 null 的对象类型。
 * 注意: 数组也会返回 true，因为 typeof [] === 'object'。
 *
 * @param fn - 要检查的值
 * @returns 如果值是对象（非 null）返回 true
 *
 * @example
 * ```typescript
 * isObject({});            // true
 * isObject([]);            // true - 数组也是对象
 * isObject(new Date());    // true
 * isObject(null);          // false - null 不是对象
 * isObject('string');      // false
 * isObject(123);           // false
 * isObject(() => {});      // false - 函数不是对象
 * ```
 */
export const isObject = (fn: any): fn is object =>
  !isNil(fn) && typeof fn === 'object';

/**
 * 检查值是否为纯对象
 *
 * 纯对象是指直接由 Object 构造函数创建的对象，
 * 或者原型为 null 的对象（Object.create(null)）。
 * 类实例、数组、Map 等不是纯对象。
 *
 * @param fn - 要检查的值
 * @returns 如果值是纯对象返回 true
 *
 * @example
 * ```typescript
 * isPlainObject({});                    // true
 * isPlainObject({ foo: 'bar' });        // true
 * isPlainObject(Object.create(null));   // true
 *
 * isPlainObject([]);                    // false - 数组
 * isPlainObject(new Date());            // false - Date 实例
 * isPlainObject(new Map());             // false - Map 实例
 *
 * class MyClass {}
 * isPlainObject(new MyClass());         // false - 类实例
 * ```
 *
 * @remarks
 * 检查逻辑:
 * 1. 首先确认是对象
 * 2. 获取原型，如果为 null 则是纯对象
 * 3. 检查原型的 constructor 是否等于 Object 构造函数
 */
export const isPlainObject = (fn: any): fn is object => {
  if (!isObject(fn)) {
    return false;
  }
  const proto = Object.getPrototypeOf(fn);
  if (proto === null) {
    return true;
  }
  const ctor =
    Object.prototype.hasOwnProperty.call(proto, 'constructor') &&
    proto.constructor;
  return (
    typeof ctor === 'function' &&
    ctor instanceof ctor &&
    Function.prototype.toString.call(ctor) ===
      Function.prototype.toString.call(Object)
  );
};

/**
 * 为路径添加前导斜杠
 *
 * 确保路径以斜杠开头。用于规范化路由路径。
 * 特殊处理以 `{/` 开头的路径（用于路径参数）。
 *
 * @param path - 要处理的路径
 * @returns 带有前导斜杠的路径，如果输入为空则返回空字符串
 *
 * @example
 * ```typescript
 * addLeadingSlash('users');      // '/users'
 * addLeadingSlash('/users');     // '/users' - 已有斜杠，不变
 * addLeadingSlash('');           // ''
 * addLeadingSlash(undefined);    // ''
 * addLeadingSlash('{/id}');      // '{/id}' - 特殊路径参数格式
 * ```
 */
export const addLeadingSlash = (path?: string): string =>
  path && typeof path === 'string'
    ? path.charAt(0) !== '/' && path.substring(0, 2) !== '{/'
      ? '/' + path
      : path
    : '';

/**
 * 规范化路径
 *
 * 处理路径中的多余斜杠和尾部斜杠，确保路径格式一致。
 * - 添加前导斜杠
 * - 移除尾部斜杠
 * - 将连续的多个斜杠替换为单个斜杠
 *
 * @param path - 要规范化的路径
 * @returns 规范化后的路径，如果输入为空则返回 '/'
 *
 * @example
 * ```typescript
 * normalizePath('api/v1');       // '/api/v1'
 * normalizePath('/api/v1/');     // '/api/v1'
 * normalizePath('//api//v1//');  // '/api/v1'
 * normalizePath('');             // '/'
 * normalizePath(undefined);      // '/'
 * ```
 */
export const normalizePath = (path?: string): string =>
  path
    ? path.startsWith('/')
      ? ('/' + path.replace(/\/+$/, '')).replace(/\/+/g, '/')
      : '/' + path.replace(/\/+$/, '')
    : '/';

/**
 * 移除路径末尾的斜杠
 *
 * 如果路径以斜杠结尾，则移除它。
 * 用于统一路径格式，避免 '/api/' 和 '/api' 被当作不同路径。
 *
 * @param path - 要处理的路径
 * @returns 移除末尾斜杠后的路径
 *
 * @example
 * ```typescript
 * stripEndSlash('/api/');        // '/api'
 * stripEndSlash('/api');         // '/api' - 无尾部斜杠，不变
 * stripEndSlash('/');            // '' - 只有斜杠时返回空字符串
 * ```
 */
export const stripEndSlash = (path: string) =>
  path[path.length - 1] === '/' ? path.slice(0, path.length - 1) : path;

/**
 * 检查值是否为函数
 *
 * 包括普通函数、箭头函数、类、方法等。
 *
 * @param val - 要检查的值
 * @returns 如果值是函数返回 true
 *
 * @example
 * ```typescript
 * isFunction(() => {});          // true
 * isFunction(function() {});     // true
 * isFunction(class {});          // true - 类也是函数
 * isFunction(Math.max);          // true
 * isFunction({});                // false
 * isFunction('function');        // false
 * ```
 */
export const isFunction = (val: any): val is Function =>
  typeof val === 'function';

/**
 * 检查值是否为字符串
 *
 * @param val - 要检查的值
 * @returns 如果值是字符串返回 true
 *
 * @example
 * ```typescript
 * isString('hello');             // true
 * isString('');                  // true
 * isString(String('test'));      // true
 * isString(123);                 // false
 * isString(new String('test'));  // false - String 对象不是原始字符串
 * ```
 */
export const isString = (val: any): val is string => typeof val === 'string';

/**
 * 检查值是否为数字
 *
 * 注意: NaN 也会返回 true，因为 typeof NaN === 'number'。
 *
 * @param val - 要检查的值
 * @returns 如果值是数字返回 true
 *
 * @example
 * ```typescript
 * isNumber(123);                 // true
 * isNumber(0);                   // true
 * isNumber(-1.5);                // true
 * isNumber(NaN);                 // true - 注意这点
 * isNumber(Infinity);            // true
 * isNumber('123');               // false
 * isNumber(new Number(123));     // false
 * ```
 */
export const isNumber = (val: any): val is number => typeof val === 'number';

/**
 * 检查值是否为字符串 'constructor'
 *
 * 用于在遍历对象属性时跳过 constructor 属性。
 * 这在处理类原型和元数据时很有用。
 *
 * @param val - 要检查的值
 * @returns 如果值等于 'constructor' 返回 true
 *
 * @example
 * ```typescript
 * isConstructor('constructor');  // true
 * isConstructor('other');        // false
 *
 * // 使用场景
 * Object.keys(MyClass.prototype).forEach(key => {
 *   if (isConstructor(key)) return; // 跳过 constructor
 *   // 处理其他方法...
 * });
 * ```
 */
export const isConstructor = (val: any): boolean => val === 'constructor';

/**
 * 检查值是否为 null 或 undefined
 *
 * nil 是 null 和 undefined 的统称。
 * 这在需要同时检查两种"空"值时很有用。
 *
 * @param val - 要检查的值
 * @returns 如果值是 null 或 undefined 返回 true
 *
 * @example
 * ```typescript
 * isNil(null);                   // true
 * isNil(undefined);              // true
 * isNil(void 0);                 // true
 * isNil('');                     // false - 空字符串不是 nil
 * isNil(0);                      // false
 * isNil(false);                  // false
 * isNil(NaN);                    // false
 * ```
 */
export const isNil = (val: any): val is null | undefined =>
  isUndefined(val) || val === null;

/**
 * 检查数组是否为空
 *
 * 如果数组为 null、undefined 或长度为 0，则认为是空的。
 *
 * @param array - 要检查的数组
 * @returns 如果数组为空返回 true
 *
 * @example
 * ```typescript
 * isEmpty([]);                   // true
 * isEmpty(null);                 // true
 * isEmpty(undefined);            // true
 * isEmpty([1, 2, 3]);            // false
 * isEmpty(['']);                 // false - 有一个空字符串元素
 * ```
 */
export const isEmpty = (array: any): boolean => !(array && array.length > 0);

/**
 * 检查值是否为 Symbol
 *
 * Symbol 是 ES6 引入的原始类型，用于创建唯一标识符。
 * 在 NestJS 中，Symbol 常用于元数据键。
 *
 * @param val - 要检查的值
 * @returns 如果值是 Symbol 返回 true
 *
 * @example
 * ```typescript
 * isSymbol(Symbol());             // true
 * isSymbol(Symbol('desc'));       // true
 * isSymbol(Symbol.for('key'));    // true
 * isSymbol('symbol');             // false
 * isSymbol({});                   // false
 * ```
 */
export const isSymbol = (val: any): val is symbol => typeof val === 'symbol';
