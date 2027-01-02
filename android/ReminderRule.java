package app.tymline.planner;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;

final class ReminderRule {
 final LocalDate base,until;
 final int step,lead,minute;
 final ChronoUnit unit;
 final boolean single;
 final Set<LocalDate> excluded=new HashSet<>();
 final List<LocalDate[]> pauses=new ArrayList<>();
 ReminderRule(String start,String limit,String kind,int every,int daysBefore,int time) {
  base=LocalDate.parse(start);
  until=limit.isEmpty()?null:LocalDate.parse(limit);
  single="once".equals(kind);
  unit="year".equals(kind)?ChronoUnit.YEARS:"month".equals(kind)?ChronoUnit.MONTHS:
    "week".equals(kind)?ChronoUnit.WEEKS:ChronoUnit.DAYS;
  if(every<1||time<0||time>=1440||daysBefore<0)throw new IllegalArgumentException();
  step=every;lead=daysBefore;minute=time;
 }
 long at(LocalDate date,ZoneId zone){
  return date.minusDays(lead).atTime(minute/60,minute%60).atZone(zone).toInstant().toEpochMilli();
 }
 // Always advance from the original date. A Jan 31 bill returns to Mar 31 after February.
 LocalDate next(long after,ZoneId zone){
  LocalDate target=Instant.ofEpochMilli(after).atZone(zone).toLocalDate().plusDays(lead);
  long k=single?0:Math.max(0,unit.between(base,target)/step-1);
  while(true){
   LocalDate d=base.plus(k*step,unit);
   if(until!=null&&!d.isBefore(until))return null;
   LocalDate resume=null;
   for(LocalDate[] span:pauses)
    if(!d.isBefore(span[0])&&d.isBefore(span[1])){resume=span[1];break;}
   if(resume==null&&!excluded.contains(d)&&at(d,zone)>after)return d;
   if(single)return null;
   k=resume==null?k+1:Math.max(k+1,unit.between(base,resume)/step);
  }
 }
}
