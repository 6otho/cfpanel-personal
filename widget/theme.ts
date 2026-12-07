import { Widget, type ShapeStyle, type DynamicShapeStyle } from "scripting"

/**
 * 透明模式适配工具
 *
 * 在透明模式下，小组件没有系统容器背景，需要确保所有颜色有足够对比度。
 * System label colors(label, secondaryLabel, tertiaryLabel, quaternaryLabel)
 * 在透明模式下可能不可见，需要替换为固定颜色。
 */

/** 当前是否处于透明背景模式 */
export const isTransparent = Widget.isTransparentBackground

/**
 * 根据透明模式返回合适的文本颜色
 * 透明模式下使用固定颜色替换 system label colors
 */

/** 主要文字颜色 - 透明模式下用 white/black 替代 label */
export const textPrimary = (): ShapeStyle | DynamicShapeStyle => {
  return isTransparent ? darkLight("#FFFFFF", "#000000") : "label"
}

/** 次要文字颜色 */
export const textSecondary = (): ShapeStyle | DynamicShapeStyle => {
  return isTransparent ? darkLight("rgba(255,255,255,0.85)", "rgba(0,0,0,0.75)") : "secondaryLabel"
}

/** 三级文字颜色 */
export const textTertiary = (): ShapeStyle | DynamicShapeStyle => {
  return isTransparent ? darkLight("rgba(255,255,255,0.65)", "rgba(0,0,0,0.55)") : "tertiaryLabel"
}

/** 四级/最淡文字颜色 */
export const textQuaternary = (): ShapeStyle | DynamicShapeStyle => {
  return isTransparent ? darkLight("rgba(255,255,255,0.45)", "rgba(0,0,0,0.35)") : "quaternaryLabel"
}

/** 进度条背景色 - 透明模式下用半透明白/黑 */
export const barBackground = (): ShapeStyle | DynamicShapeStyle => {
  return isTransparent ? darkLight("rgba(255,255,255,0.2)", "rgba(0,0,0,0.2)") : "quaternaryLabel"
}

/** 矩形/容器背景色 */
export const surfaceBackground = (): ShapeStyle | DynamicShapeStyle => {
  return isTransparent ? darkLight("rgba(255,255,255,0.1)", "rgba(0,0,0,0.1)") : "secondarySystemBackground"
}

// /** 橙色主题色 */ // 保持 systemOrange 不变，它自带对比度

/**
 * 在透明模式下创建一个有自适应背景的容器
 */
export const containerBackgroundStyle = (): ShapeStyle | DynamicShapeStyle => {
  return isTransparent ? darkLight("rgba(255,255,255,0.08)", "rgba(0,0,0,0.15)") : "clear"
}

/**
 * 返回 { light, dark } 结构的 DynamicShapeStyle，用于支持自动切换
 */
export function darkLight(light: string, dark: string): DynamicShapeStyle {
  return { light, dark } as DynamicShapeStyle
}