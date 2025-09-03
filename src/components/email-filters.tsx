import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Filter, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

interface EmailFiltersProps {
  onFilterChange: (query: string) => void;
}

export function EmailFilters({ onFilterChange }: EmailFiltersProps) {
  const [showFilters, setShowFilters] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [hasAttachment, setHasAttachment] = useState(false);
  const [afterDate, setAfterDate] = useState<Date>();
  const [beforeDate, setBeforeDate] = useState<Date>();

  const handleApplyFilters = () => {
    let query = "";

    if (from) query += ` from:${from}`;
    if (to) query += ` to:${to}`;
    if (subject) query += ` subject:${subject}`;
    if (hasAttachment) query += " has:attachment";
    if (afterDate) query += ` after:${format(afterDate, "yyyy/MM/dd")}`;
    if (beforeDate) query += ` before:${format(beforeDate, "yyyy/MM/dd")}`;

    onFilterChange(query.trim());
  };

  const handleClearFilters = () => {
    setFrom("");
    setTo("");
    setSubject("");
    setHasAttachment(false);
    setAfterDate(undefined);
    setBeforeDate(undefined);
    onFilterChange("");
  };

  return (
    <Popover open={showFilters} onOpenChange={setShowFilters}>
      <PopoverTrigger asChild>
        <Button 
          variant="ghost" 
          size="sm"
          className={cn(
            "text-muted-foreground hover:text-foreground",
            showFilters && "bg-accent text-accent-foreground"
          )}
        >
          <Filter className="h-4 w-4 mr-2" />
          Filters
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[400px] p-4" align="start">
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>From</Label>
            <Input
              placeholder="Sender email"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </div>
          
          <div className="space-y-2">
            <Label>To</Label>
            <Input
              placeholder="Recipient email"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label>Subject</Label>
            <Input
              placeholder="Email subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label>Date Range</Label>
            <div className="flex gap-4">
              <div className="flex-1">
                <Input
                  type="date"
                  value={afterDate ? format(afterDate, "yyyy-MM-dd") : ""}
                  onChange={e => setAfterDate(e.target.value ? new Date(e.target.value) : undefined)}
                  className="w-full"
                  placeholder="After date"
                  max={beforeDate ? format(beforeDate, "yyyy-MM-dd") : undefined}
                />
              </div>
              <div className="flex-1">
                <Input
                  type="date"
                  value={beforeDate ? format(beforeDate, "yyyy-MM-dd") : ""}
                  onChange={e => setBeforeDate(e.target.value ? new Date(e.target.value) : undefined)}
                  className="w-full"
                  placeholder="Before date"
                  min={afterDate ? format(afterDate, "yyyy-MM-dd") : undefined}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id="hasAttachment"
              checked={hasAttachment}
              onChange={(e) => setHasAttachment(e.target.checked)}
              className="h-4 w-4 rounded border-input bg-background"
            />
            <Label htmlFor="hasAttachment" className="text-sm font-normal">Has attachment</Label>
          </div>

          <div className="flex justify-between pt-4 border-t">
            <Button
              variant="outline"
              onClick={handleClearFilters}
              className="text-muted-foreground"
            >
              <X className="h-4 w-4 mr-2" />
              Clear
            </Button>
            <Button
              onClick={() => {
                handleApplyFilters();
                setShowFilters(false);
              }}
            >
              Apply Filters
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
} 