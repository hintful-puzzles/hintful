# Spec Delta

## MODIFIED Requirements

### Requirement: The logo is this project's own drawing

The logo SHALL be this project's own drawing, held in `public/favicon.svg`,
which is the single source of every generated PWA icon. It shows a puzzle grid
of three by three cells in a speech bubble, the cells of one color forming an
H. The app SHALL ship no third-party logo. The icons that depict a browser's
own controls in the install instructions are drawn from an openly licensed icon
set and are not logos.

#### Scenario: An installed icon

- **WHEN** the build generates the icons an installed app shows
- **THEN** each is generated from `public/favicon.svg`
- **AND** no part of the bubble is cut off by a round mask
