import { forwardRef, useState, type ComponentRef } from 'react'
import { TextInput, View, type TextInputProps } from 'react-native'
import { c, f, radius } from '@/lib/theme'
import { Txt } from './Txt'

export const Field = forwardRef<ComponentRef<typeof TextInput>, TextInputProps & { label?: string }>(function Field({ label, style, ...rest }, ref) {
  const [focused, setFocused] = useState(false)
  return (
    <View style={{ gap: 6 }}>
      {label ? <Txt v="meta">{label}</Txt> : null}
      <TextInput
        ref={ref}
        placeholderTextColor={c.graphite}
        accessibilityLabel={label ?? rest.placeholder}
        {...rest}
        onFocus={(e) => {
          setFocused(true)
          rest.onFocus?.(e)
        }}
        onBlur={(e) => {
          setFocused(false)
          rest.onBlur?.(e)
        }}
        style={[
          {
            minHeight: 48,
            borderWidth: focused ? 2 : 1,
            borderColor: focused ? c.pine : c.rule,
            borderRadius: radius.input,
            backgroundColor: c.sheet,
            paddingHorizontal: focused ? 13 : 14,
            paddingVertical: 10,
            fontFamily: f.regular,
            fontSize: 16,
            color: c.ink,
          },
          rest.multiline ? { minHeight: 88, textAlignVertical: 'top' } : null,
          style,
        ]}
      />
    </View>
  )
})
