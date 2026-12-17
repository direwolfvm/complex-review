import type { ThemeProps } from '@rjsf/core';
import type { FormContextType, RJSFSchema, StrictRJSFSchema } from '@rjsf/utils';

import ArrayFieldItemButtonsTemplate from './templates/ArrayFieldItemButtonsTemplate';
import ArrayFieldItemTemplate from './templates/ArrayFieldItemTemplate';
import ArrayFieldTemplate from './templates/ArrayFieldTemplate';
import BaseInputTemplate from './templates/BaseInputTemplate';
import DescriptionFieldTemplate from './templates/DescriptionFieldTemplate';
import ErrorListTemplate from './templates/ErrorListTemplate';
import FieldErrorTemplate from './templates/FieldErrorTemplate';
import FieldHelpTemplate from './templates/FieldHelpTemplate';
import FieldTemplate from './templates/FieldTemplate';
import MultiSchemaFieldTemplate from './templates/MultiSchemaFieldTemplate';
import ObjectFieldTemplate from './templates/ObjectFieldTemplate';
import TitleFieldTemplate from './templates/TitleFieldTemplate';
import UnsupportedFieldTemplate from './templates/UnsupportedFieldTemplate';
import WrapIfAdditionalTemplate from './templates/WrapIfAdditionalTemplate';
import {
  AddButton,
  ClearButton,
  CopyButton,
  MoveDownButton,
  MoveUpButton,
  RemoveButton,
  SubmitButton,
} from './templates/ButtonTemplates';

import CheckboxWidget from './widgets/CheckboxWidget';
import CheckboxesWidget from './widgets/CheckboxesWidget';
import ComboBoxWidget from './widgets/ComboBoxWidget';
import DatePickerWidget from './widgets/DatePickerWidget';
import EmailWidget from './widgets/EmailWidget';
import FileWidget from './widgets/FileWidget';
import MemorableDateWidget from './widgets/MemorableDateWidget';
import NativeDateWidget from './widgets/NativeDateWidget';
import RadioWidget from './widgets/RadioWidget';
import RangeWidget from './widgets/RangeWidget';
import SelectWidget from './widgets/SelectWidget';
import TextWidget from './widgets/TextWidget';
import TextareaWidget from './widgets/TextareaWidget';
import TimePickerWidget from './widgets/TimePickerWidget';
import URLWidget from './widgets/URLWidget';

/** Generates the USWDS theme for the given generics. */
export function generateTheme<
  T = any,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = any,
>(): ThemeProps<T, S, F> {
  return {
    templates: {
      ArrayFieldItemButtonsTemplate,
      ArrayFieldItemTemplate,
      ArrayFieldTemplate,
      BaseInputTemplate,
      DescriptionFieldTemplate,
      ErrorListTemplate,
      FieldErrorTemplate,
      FieldHelpTemplate,
      FieldTemplate,
      MultiSchemaFieldTemplate,
      ObjectFieldTemplate,
      TitleFieldTemplate,
      UnsupportedFieldTemplate,
      WrapIfAdditionalTemplate,
      ButtonTemplates: {
        AddButton,
        ClearButton,
        CopyButton,
        MoveDownButton,
        MoveUpButton,
        RemoveButton,
        SubmitButton,
      },
    },
    widgets: {
      CheckboxWidget,
      CheckboxesWidget,
      // Opt-in alternative to the select for long lists: ui:widget 'ComboBoxWidget'.
      ComboBoxWidget,
      // Opt-in USWDS date picker (calendar popup): ui:widget 'DatePickerWidget'.
      DatePickerWidget,
      // `format: date` and `ui:widget: 'date'` / `'alt-date'` render the USWDS
      // memorable date; the browser's date input is `NativeDateWidget`.
      DateWidget: MemorableDateWidget,
      AltDateWidget: MemorableDateWidget,
      NativeDateWidget,
      EmailWidget,
      FileWidget,
      RadioWidget,
      RangeWidget,
      SelectWidget,
      TextWidget,
      TextareaWidget,
      // Opt-in USWDS time picker: ui:widget 'TimePickerWidget'.
      TimePickerWidget,
      URLWidget,
    },
  };
}

/** The RJSF theme adapting RJSF rendering to USWDS markup and styling. */
const Theme: ThemeProps = generateTheme();

export default Theme;
