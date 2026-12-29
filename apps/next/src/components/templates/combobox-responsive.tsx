'use client'

import { useEffect, useState, type FC } from 'react'
import { useMedia } from 'react-use'

import type { ComboboxOption } from '@/lib/types/templates'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Drawer, DrawerContent, DrawerTitle, DrawerTrigger } from '@/components/ui/drawer'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Icons } from '@/components/common/icons'

/* -------------------------------------------------------------------------- */
/*                                  COMBOBOX                                  */
/* -------------------------------------------------------------------------- */

type ComboBoxResponsiveProps = {
	items: ComboboxOption[]
	label: string
	selected: ComboboxOption
	setSelected: (item: ComboboxOption) => void
	header?: string
	disabled?: boolean
	className?: string
}

/**
 * @notice A responsive combobox that will display a popover on desktop and a drawer on mobile
 * @param items The list of items to display
 * @param label The label to display on the button
 * @param selected The currently selected item
 * @param setSelected The function triggered when an item is selected
 * @param header The header to display in the drawer (default: 'Select a {label}')
 * @param disabled Whether the whole combobox is disabled (default: false)
 * @param className Additional classes to apply to the button
 * @dev Modified from shadcn/ui
 * @see https://ui.shadcn.com/docs/components/combobox
 */
const ComboBoxResponsive: FC<ComboBoxResponsiveProps> = (props) => {
	const { label, className, selected, disabled, header, setSelected } = props
	const [open, setOpen] = useState<boolean>(false)

	const isDesktop = useMedia('(min-width: 768px)', false) // md

	useEffect(() => {
		if (disabled) setOpen(false)
	}, [disabled])

	const trigger = (
		<Button
			type="button"
			disabled={disabled}
			aria-label={selected ? `${label}: ${selected.label}` : label}
			variant="outline"
			className={cn('flex items-center justify-start', isDesktop ? 'w-full' : 'w-[250px]', className)}
		>
			{selected ? (
				selected.label
			) : (
				<>
					<Icons.down className="mr-2 size-4" /> {label}
				</>
			)}
		</Button>
	)
	const list = <ItemList items={props.items} label={label} setOpen={setOpen} setSelectedItem={setSelected} />

	if (isDesktop) {
		return (
			<Popover open={open && !disabled} onOpenChange={setOpen}>
				<PopoverTrigger asChild>{trigger}</PopoverTrigger>
				<PopoverContent className="w-[250px] p-0" align="start" aria-label={label}>
					{list}
				</PopoverContent>
			</Popover>
		)
	}

	return (
		<Drawer open={open && !disabled} onOpenChange={setOpen} autoFocus>
			<DrawerTrigger asChild>{trigger}</DrawerTrigger>
			<DrawerContent aria-describedby={undefined}>
				<DrawerTitle className="text-secondary-foreground mt-2 text-center text-base font-medium">
					{header ?? `Select a ${label.toLowerCase()}`}
				</DrawerTitle>
				<div className="mt-4 border-t">{list}</div>
			</DrawerContent>
		</Drawer>
	)
}

/* -------------------------------------------------------------------------- */
/*                                    LIST                                    */
/* -------------------------------------------------------------------------- */

type ItemListProps = {
	items: ComboboxOption[]
	label: string
	setOpen: (open: boolean) => void
	setSelectedItem: (item: ComboboxOption) => void
}

const ItemList: FC<ItemListProps> = ({ items, label, setOpen, setSelectedItem }) => {
	return (
		<Command label={`Filter ${label.toLowerCase()}s`}>
			<CommandInput placeholder={`Filter ${label.toLowerCase()}s...`} />
			<CommandList>
				<CommandEmpty role="status">No results found.</CommandEmpty>
				<CommandGroup>
					{items.map((item) => (
						<CommandItem
							key={item.value}
							value={item.value}
							keywords={[item.label]}
							onSelect={() => {
								setSelectedItem(item)
								setOpen(false)
							}}
						>
							<div className="flex items-center">{item.label}</div>
						</CommandItem>
					))}
				</CommandGroup>
			</CommandList>
		</Command>
	)
}

export default ComboBoxResponsive
