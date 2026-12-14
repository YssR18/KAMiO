'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import * as SwitchPrimitive from '@radix-ui/react-switch'

/**
 * Toggle switch. The default look is Uiverse "old-fish-66" (see styles.css);
 * `variant="theme"` is the sun/moon switch used only for dark mode.
 */
function Switch({
  className,
  variant = 'default',
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root> & {
  variant?: 'default' | 'theme'
}) {
  const theme = variant === 'theme'
  return (
    <SwitchPrimitive.Root data-slot="switch" className={cn(theme ? 'kswitch-theme' : 'kswitch', className)} {...props}>
      <SwitchPrimitive.Thumb data-slot="switch-thumb" className={theme ? 'kswitch-theme-thumb' : 'kswitch-thumb'} />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
