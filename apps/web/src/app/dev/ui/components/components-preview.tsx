"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AspectRatio,
  Avatar,
  AvatarFallback,
  Badge,
  Button,
  Calendar,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Checkbox,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
  DatePicker,
  DateRangePicker,
  type DateRange,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  EmptyState,
  IconButton,
  Input,
  Label,
  LoadingIndicator,
  NativeSelect,
  Pagination,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Progress,
  RadioGroup,
  RadioGroupItem,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
  Skeleton,
  Slider,
  Spinner,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  Toggle,
  ToggleGroup,
  ToggleGroupItem,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@arclivo/ui";
import { CalendarDays, Check, ChevronDown, Copy, MoreHorizontal, Plus, Search, Trash2 } from "lucide-react";

function DemoCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <p className="text-xs leading-5 text-muted-foreground">{description}</p>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export function ComponentsPreview() {
  const [loading, setLoading] = useState(false);
  const [checked, setChecked] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [sliderValue, setSliderValue] = useState([42]);
  const [calendarDate, setCalendarDate] = useState<Date | undefined>();
  const [dateRange, setDateRange] = useState<DateRange | undefined>();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState(false);

  const simulateLoading = () => {
    setLoading(true);
    window.setTimeout(() => setLoading(false), 900);
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 xl:grid-cols-2">
        <DemoCard title="Buttons" description="Variants, sizes, loading prevention, icon buttons, and full-width layout.">
          <div className="flex flex-wrap items-center gap-2">
            <Button>Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="destructive" leadingIcon={<Trash2 size={15} aria-hidden="true" />}>Delete</Button>
            <Button variant="success">Success</Button>
            <Button variant="link">Link style</Button>
            <Button size="sm">Small</Button>
            <Button size="lg">Large</Button>
            <Button
              loading={loading}
              loadingLabel="Working"
              onClick={simulateLoading}
              disabled={loading}
            >
              {loading ? "Processing" : "Simulate loading"}
            </Button>
            <IconButton label="Add example item" icon={<Plus size={16} aria-hidden="true" />} onClick={() => toast.success("Example action activated")} />
            <Button fullWidth className="sm:max-w-52">Full width on small screens</Button>
          </div>
        </DemoCard>

        <DemoCard title="Inputs" description="Semantic tokens, labels, focus rings, and validation presentation.">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="demo-name">Name</Label>
              <Input id="demo-name" placeholder="Enter a sample name" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="demo-invalid">Validation state</Label>
              <Input id="demo-invalid" invalid aria-describedby="demo-error" defaultValue="not-an-email" />
              <p id="demo-error" className="text-xs text-destructive">Please enter a valid email address.</p>
            </div>
            <div className="grid gap-2 sm:col-span-2">
              <Label htmlFor="demo-note">Textarea</Label>
              <Textarea id="demo-note" placeholder="Optional notes..." rows={3} />
            </div>
          </div>
        </DemoCard>

        <DemoCard title="Selections" description="Radix-based checkbox, radio, switch, slider, and native select controls.">
          <div className="grid gap-5">
            <div className="flex items-center gap-2">
              <Checkbox id="demo-checkbox" checked={checked} onCheckedChange={(value) => setChecked(value === true)} />
              <Label htmlFor="demo-checkbox">Include the sample setting</Label>
            </div>
            <RadioGroup defaultValue="compact" aria-label="Density" className="flex gap-4">
              <div className="flex items-center gap-2">
                <RadioGroupItem id="density-compact" value="compact" />
                <Label htmlFor="density-compact">Compact</Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem id="density-comfortable" value="comfortable" />
                <Label htmlFor="density-comfortable">Comfortable</Label>
              </div>
            </RadioGroup>
            <div className="flex items-center gap-3">
              <Switch id="demo-switch" checked={enabled} onCheckedChange={setEnabled} />
              <Label htmlFor="demo-switch">Enable preview option</Label>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="demo-slider">Demo range · {sliderValue[0]}</Label>
              <Slider id="demo-slider" aria-label="Demo range" value={sliderValue} max={100} step={1} onValueChange={setSliderValue} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="demo-native-select">Native select</Label>
              <NativeSelect id="demo-native-select" defaultValue="active">
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="archived">Archived</option>
              </NativeSelect>
            </div>
            <div className="grid gap-2">
              <Label>Styled select</Label>
              <Select defaultValue="indigo">
                <SelectTrigger aria-label="Select accent preview">
                  <SelectValue placeholder="Choose an accent" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="indigo">Indigo</SelectItem>
                  <SelectItem value="teal">Teal</SelectItem>
                  <SelectItem value="blue">Blue</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </DemoCard>

        <DemoCard title="Status and data display">
          <div className="flex flex-wrap items-center gap-2">
            <Badge>Default</Badge>
            <Badge variant="secondary">Secondary</Badge>
            <Badge variant="outline">Outline</Badge>
            <Badge variant="success">Success</Badge>
            <Badge variant="warning">Warning</Badge>
            <Badge variant="destructive">Needs attention</Badge>
            <Badge variant="info">Information</Badge>
            <Avatar><AvatarFallback>AC</AvatarFallback></Avatar>
            <Spinner label="Loading" />
            <LoadingIndicator label="Saving sample preferences" />
            <Button variant="outline" onClick={simulateLoading} loading={loading}>Progress state</Button>
          </div>
          <Progress className="mt-5" value={68} aria-label="Demonstration completion" />
          <Separator className="my-5" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-40" />
          </div>
        </DemoCard>

        <DemoCard title="Date and calendar">
          <div className="flex flex-wrap gap-3">
            <DatePicker value={calendarDate} onChange={setCalendarDate} />
            <DateRangePicker value={dateRange} onChange={setDateRange} />
          </div>
          <div className="mt-4 flex justify-center overflow-x-auto rounded-md border border-border">
            <Calendar mode="single" selected={calendarDate} onSelect={setCalendarDate} />
          </div>
        </DemoCard>

        <DemoCard title="Tabs and toggles">
          <Tabs defaultValue="general">
            <TabsList aria-label="Settings preview tabs">
              <TabsTrigger value="general">General</TabsTrigger>
              <TabsTrigger value="appearance">Appearance</TabsTrigger>
            </TabsList>
            <TabsContent value="general"><p className="text-sm text-muted-foreground">General settings preview content.</p></TabsContent>
            <TabsContent value="appearance"><p className="text-sm text-muted-foreground">Appearance settings preview content.</p></TabsContent>
          </Tabs>
          <div className="mt-4 flex items-center gap-3">
            <Toggle aria-label="Toggle sample pin"><Check size={15} aria-hidden="true" /></Toggle>
            <ToggleGroup type="single" defaultValue="week" aria-label="Select calendar range">
              <ToggleGroupItem value="week">Week</ToggleGroupItem>
              <ToggleGroupItem value="month">Month</ToggleGroupItem>
            </ToggleGroup>
          </div>
        </DemoCard>

        <DemoCard title="Accordion and collapsible">
          <Accordion type="single" collapsible>
            <AccordionItem value="accessibility">
              <AccordionTrigger>Accessibility details</AccordionTrigger>
              <AccordionContent>Keyboard and screen reader behavior is provided by Radix primitives.</AccordionContent>
            </AccordionItem>
            <AccordionItem value="theme">
              <AccordionTrigger>Theme details</AccordionTrigger>
              <AccordionContent>Colors come from shared light and dark semantic tokens.</AccordionContent>
            </AccordionItem>
          </Accordion>
          <Collapsible open={expanded} onOpenChange={setExpanded} className="mt-3">
            <CollapsibleTrigger asChild>
              <Button variant="outline" size="sm" trailingIcon={<ChevronDown size={14} aria-hidden="true" />}>
                {expanded ? "Hide details" : "Show details"}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="pt-3 text-sm text-muted-foreground">
              Collapsible content is keyboard-operable and controlled by Radix.
            </CollapsibleContent>
          </Collapsible>
        </DemoCard>

        <DemoCard title="Overlays and menus">
          <div className="flex flex-wrap gap-2">
            <Dialog>
              <DialogTrigger asChild><Button variant="outline">Open dialog</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Dialog preview</DialogTitle>
                  <DialogDescription>Focus is trapped while open and restored after closing.</DialogDescription>
                </DialogHeader>
                <p className="text-sm text-muted-foreground">No business action is performed.</p>
              </DialogContent>
            </Dialog>
            <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
              <Button variant="destructive" onClick={() => setConfirmOpen(true)}>Confirm preview</Button>
              <AlertDialogContent>
                <AlertDialogTitle>Confirm sample action?</AlertDialogTitle>
                <AlertDialogDescription>This action only displays a toast; no records are changed.</AlertDialogDescription>
                <div className="flex justify-end gap-2">
                  <AlertDialogCancel><Button variant="outline">Cancel</Button></AlertDialogCancel>
                  <AlertDialogAction>
                    <Button variant="destructive" onClick={() => toast.success("Sample confirmation completed")}>Confirm</Button>
                  </AlertDialogAction>
                </div>
              </AlertDialogContent>
            </AlertDialog>
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="outline" trailingIcon={<MoreHorizontal size={15} aria-hidden="true" />}>More</Button></DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuItem onSelect={() => toast.success("Copy preview selected")}><Copy size={14} aria-hidden="true" /> Copy</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => toast.info("This is a non-destructive sample action")}><Search size={14} aria-hidden="true" /> Inspect</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Popover>
              <PopoverTrigger asChild><Button variant="outline">Popover</Button></PopoverTrigger>
              <PopoverContent><p className="text-sm">Popover content stays within the viewport.</p></PopoverContent>
            </Popover>
            <Tooltip>
              <TooltipTrigger asChild><Button variant="ghost" size="icon" aria-label="Calendar information"><CalendarDays size={16} aria-hidden="true" /></Button></TooltipTrigger>
              <TooltipContent>Calendar preview</TooltipContent>
            </Tooltip>
          </div>
          <ContextMenu>
            <ContextMenuTrigger asChild>
              <button type="button" className="mt-4 w-full rounded-md border border-dashed border-border p-3 text-left text-xs text-muted-foreground">
                Right-click or use the context-menu key for sample actions.
              </button>
            </ContextMenuTrigger>
            <ContextMenuContent>
              <ContextMenuItem onSelect={() => toast.success("Sample context action")}>Open sample</ContextMenuItem>
              <ContextMenuItem onSelect={() => toast.info("No data was changed")}>More information</ContextMenuItem>
            </ContextMenuContent>
          </ContextMenu>
        </DemoCard>

        <DemoCard title="Popover, aspect ratio and scroll area">
          <div className="grid gap-4 sm:grid-cols-2">
            <AspectRatio ratio={16 / 9} className="overflow-hidden rounded-md bg-muted">
              <div className="grid h-full place-items-center text-sm text-muted-foreground">16:9 media placeholder</div>
            </AspectRatio>
            <ScrollArea className="h-32 rounded-md border border-border p-3">
              <ul className="space-y-2 text-sm text-muted-foreground">
                {Array.from({ length: 8 }, (_, index) => <li key={index}>Scrollable sample row {index + 1}</li>)}
              </ul>
            </ScrollArea>
          </div>
        </DemoCard>

        <DemoCard title="Pagination">
          <p className="mb-3 text-sm text-muted-foreground">Current preview page: {page}</p>
          <Pagination page={page} pageCount={5} onPageChange={setPage} />
        </DemoCard>

        <DemoCard title="Command search" description="Use Ctrl/⌘ K in the application header to open the route command palette.">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Search size={16} aria-hidden="true" />
            Keyboard navigation, category groups, Escape handling, and recent selections are available.
          </div>
        </DemoCard>

        <DemoCard title="Layout primitives">
          <EmptyState title="No preview records" description="Empty states explain what is missing without implying a failed request." />
        </DemoCard>
      </div>
    </div>
  );
}
