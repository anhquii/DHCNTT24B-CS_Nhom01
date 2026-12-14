import type { ComponentProps } from 'react';
import {
  ArrowRight,
  CaretRight,
  ChatCircle,
  GridFour,
  Headset,
  House,
  IdentificationCard,
  MagnifyingGlass,
  MapPin,
  MapTrifold,
  Megaphone,
  Racquet,
  Ticket,
  Trophy,
  User,
} from '@phosphor-icons/react';

type IconProps = Omit<ComponentProps<typeof GridFour>, 'size'> & {
  width?: number | string;
  height?: number | string;
  size?: number | string;
};

function resolveSize(props: IconProps, fallback: number): number | string {
  return props.size ?? props.width ?? props.height ?? fallback;
}

export function IconCourtGrid(props: IconProps) {
  return <GridFour size={resolveSize(props, 20)} weight="regular" aria-hidden="true" className={props.className} />;
}

export function IconCourtMap(props: IconProps) {
  return <MapTrifold size={resolveSize(props, 28)} weight="regular" aria-hidden="true" className={props.className} />;
}

export function IconHome(props: IconProps) {
  return <House size={resolveSize(props, 18)} weight="regular" aria-hidden="true" className={props.className} />;
}

export function IconChat(props: IconProps) {
  return <ChatCircle size={resolveSize(props, 18)} weight="regular" aria-hidden="true" className={props.className} />;
}

export function IconUser(props: IconProps) {
  return <User size={resolveSize(props, 18)} weight="regular" aria-hidden="true" className={props.className} />;
}

export function IconSearch(props: IconProps) {
  return <MagnifyingGlass size={resolveSize(props, 18)} weight="regular" aria-hidden="true" className={props.className} />;
}

export function IconOrderTicket(props: IconProps) {
  return <Ticket size={resolveSize(props, 24)} weight="regular" aria-hidden="true" className={props.className} />;
}

export function IconMemberCard(props: IconProps) {
  return <IdentificationCard size={resolveSize(props, 24)} weight="regular" aria-hidden="true" className={props.className} />;
}

export function IconHeadset(props: IconProps) {
  return <Headset size={resolveSize(props, 24)} weight="regular" aria-hidden="true" className={props.className} />;
}

export function IconMegaphone(props: IconProps) {
  return <Megaphone size={resolveSize(props, 16)} weight="regular" aria-hidden="true" className={props.className} />;
}

export function IconChevronRight(props: IconProps) {
  return <CaretRight size={resolveSize(props, 16)} weight="regular" aria-hidden="true" className={props.className} />;
}

export function IconArrowRight(props: IconProps) {
  return <ArrowRight size={resolveSize(props, 16)} weight="regular" aria-hidden="true" className={props.className} />;
}

export function IconRacket(props: IconProps) {
  return <Racquet size={resolveSize(props, 18)} weight="regular" aria-hidden="true" className={props.className} />;
}

export function IconMapPin(props: IconProps) {
  return <MapPin size={resolveSize(props, 18)} weight="regular" aria-hidden="true" className={props.className} />;
}

export function IconTrophy(props: IconProps) {
  return <Trophy size={resolveSize(props, 18)} weight="regular" aria-hidden="true" className={props.className} />;
}
