import { render, screen } from '@testing-library/react';
import { ResidenceName } from './PropertyBits';

describe('ResidenceName', () => {
  test('keeps the exact name as text, so copying and searching still work', () => {
    render(<h1><ResidenceName name="Campus Africa - Amani House" /></h1>);
    expect(screen.getByRole('heading')).toHaveTextContent(/^Campus Africa - Amani House$/, { normalizeWhitespace: false });
  });

  test('ties the dash to the word before it, so no line starts with a dash', () => {
    render(<h1><ResidenceName name="Campus Africa - Amani House" /></h1>);
    expect(screen.getByText('Africa -')).toHaveClass('whitespace-nowrap');
  });

  test('leaves names without a dash alone', () => {
    render(<p><ResidenceName name="Braamfontein Gate" /></p>);
    expect(screen.getByText('Braamfontein Gate')).toBeInstanceOf(HTMLParagraphElement);
  });
});
