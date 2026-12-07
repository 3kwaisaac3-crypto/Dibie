import React from 'react'

// Carte : surface blanche arrondie. as="section" | "article" | "div"…
// tone : accent coloré du bord supérieur (brand, success, info, warning, creative, level-1…)
export default function DibieCard({ as: Tag = 'div', tone, padding = 'md', className = '', children, ...rest }) {
  const classes = ['dibie-card', `dibie-card--pad-${padding}`, tone ? `dibie-card--tone dibie-tone-${tone}` : '', className]
    .filter(Boolean).join(' ')
  return <Tag className={classes} {...rest}>{children}</Tag>
}
