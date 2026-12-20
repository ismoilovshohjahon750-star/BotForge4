import React from 'react';
import nodejsLogo from '../assets/logos/nodejs.svg';
import pythonLogo from '../assets/logos/python.svg';
import goLogo from '../assets/logos/go.svg';
import rustLogo from '../assets/logos/rust.svg';
import rubyLogo from '../assets/logos/ruby.svg';
import phpLogo from '../assets/logos/php.svg';

interface LogoProps {
  className?: string;
}

export const NodeJsIcon: React.FC<LogoProps> = ({ className = 'w-6 h-6' }) => (
  <img src={nodejsLogo} alt="Node.js" className={`${className} object-contain`} draggable={false} />
);

export const PythonIcon: React.FC<LogoProps> = ({ className = 'w-6 h-6' }) => (
  <img src={pythonLogo} alt="Python" className={`${className} object-contain`} draggable={false} />
);

export const GoIcon: React.FC<LogoProps> = ({ className = 'w-6 h-6' }) => (
  <img src={goLogo} alt="Go" className={`${className} object-contain`} draggable={false} />
);

export const RustIcon: React.FC<LogoProps> = ({ className = 'w-6 h-6' }) => (
  <img src={rustLogo} alt="Rust" className={`${className} object-contain`} draggable={false} />
);

export const RubyIcon: React.FC<LogoProps> = ({ className = 'w-6 h-6' }) => (
  <img src={rubyLogo} alt="Ruby" className={`${className} object-contain`} draggable={false} />
);

export const PhpIcon: React.FC<LogoProps> = ({ className = 'w-6 h-6' }) => (
  <img src={phpLogo} alt="PHP" className={`${className} object-contain`} draggable={false} />
);

export const LanguageIcons: React.FC = () => {
  return (
    <div className="flex items-center justify-center gap-4 py-4">
      <NodeJsIcon />
      <PythonIcon />
      <GoIcon />
      <RustIcon />
      <RubyIcon />
      <PhpIcon />
    </div>
  );
};

export default LanguageIcons;
